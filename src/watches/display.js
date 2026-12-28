// Copyright QubeTX — tikset.com

import hands from "./hands.svg?raw";
import watch from "./status.svg?raw";
import { handAngles, WatchMotion } from "./motion.js";
import { OPEN, REST, positionCase, smooth } from "./strap.js";

export function mountHands(container) {
  container.insertAdjacentHTML("beforeend", hands);
  const pointers = ["hour", "minute", "second"].map((id) =>
    container.querySelector("#watch-" + id),
  );
  return (date) => {
    handAngles(date).forEach((angle, i) =>
      pointers[i].setAttribute("transform", `rotate(${angle})`),
    );
  };
}

export function mountStatusWatch(container) {
  container.innerHTML = watch;
  const parts = Object.fromEntries(
    Array.from(container.querySelectorAll("[id]"), (el) => [el.id, el]),
  );
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let motion = new WatchMotion();
  let frame = null;
  let pose;
  let checking = false;
  let resetDepth = 0;
  const rotate = (part, angle) =>
    parts[part].setAttribute("transform", `rotate(${angle})`);
  const press = (part, amount) =>
    parts[part].setAttribute("transform", `translate(${-1.2 * amount} 0)`);

  function paint() {
    const t = motion.pose;
    if (pose !== t) {
      positionCase(parts, t);
      pose = t;
      // The small dials wind down independently as the case seats.
      const reveal = Math.min(t, OPEN);
      rotate("registerA", 238 * (1 - smooth((reveal - 525) / 340)));
      rotate("registerB", -206 * (1 - smooth((reveal - 625) / 295)));
      press("press", Math.sin(Math.PI * smooth((reveal - 505) / 191)));
    }
    rotate("needle", motion.angle);
    const reset = motion.reset;
    const depth = reset
      ? Math.sin(Math.PI * smooth((motion.last - reset.start) / 180))
      : 0;
    if (depth !== resetDepth) {
      press("reset", depth);
      resetDepth = depth;
    }
  }

  function tick(now) {
    motion.advance(now);
    paint();
    frame = motion.pose === REST ? null : requestAnimationFrame(tick);
  }

  function update() {
    if (document.hidden || reduced.matches) {
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
        motion = new WatchMotion();
        paint();
      }
      return;
    }
    if (checking) {
      motion.start(performance.now());
      if (frame === null) frame = requestAnimationFrame(tick);
    } else if (motion.checking) motion.finish(performance.now());
  }
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  paint();
  return (active) => {
    checking = active;
    update();
  };
}
