// Copyright QubeTX — tikset.com

import { OPEN, REST, smooth } from "./strap.js";

// The SVG hands were drawn pointing to about 10 and 2 o'clock. Align their
// tips to twelve in dial coordinates, before applying the watch perspective.
const hourZero = (Math.atan2(27.37, 18.45) * 180) / Math.PI;
const minuteZero = (-Math.atan2(36.22, 31.49) * 180) / Math.PI;

export function handAngles(date) {
  const seconds = date.getSeconds();
  const minutes = date.getMinutes() + seconds / 60;
  const hours = (date.getHours() % 12) + minutes / 60;
  return [hourZero + hours * 30, minuteZero + minutes * 6, seconds * 6];
}

const TURN_MS = 1100;
const SETTLE_MS = 150;

// The case, unlike the stopwatch hand, only needs updates while changing pose.
// Use one timeline so a retry can reverse an unfinished return without a jump.
export class WatchMotion {
  pose = REST;
  angle = 0;
  checking = false;
  reset = null;
  last = 0;

  start(now) {
    this.checking = true;
    this.reset = null;
    if (this.pose === REST) {
      this.pose = 0;
      this.angle = 0;
      this.last = now;
    }
  }

  finish(now) {
    this.checking = false;
    this.finished = now;
  }

  advance(now) {
    if (this.pose === REST) return;
    const dt = Math.max(0, now - this.last);
    this.last = Math.max(this.last, now);
    if (!this.reset) {
      // Approach the seated pose from either side, including a retry mid-return.
      this.pose =
        this.pose > OPEN
          ? Math.max(OPEN, this.pose - dt)
          : Math.min(OPEN, this.pose + dt);
      const spin = smooth((this.pose - 525) / 150);
      this.angle = (this.angle + (spin * dt * 360) / TURN_MS) % 360;
      if (
        this.checking ||
        this.pose !== OPEN ||
        now - this.finished < SETTLE_MS
      )
        return;

      // Only reset once the latest result holds. The text never waits for us.
      const distance = 360 - this.angle;
      this.reset = { start: now, distance, duration: 130 + distance * 0.65 };
    }
    const { start, distance, duration } = this.reset;
    const progress = (now - start) / duration;
    if (progress < 1) {
      this.angle = 360 - distance * (1 - smooth(progress));
    } else {
      this.angle = 0;
      this.pose = Math.min(REST, OPEN + now - start - duration);
      if (this.pose === REST) this.reset = null;
    }
  }
}
