// Copyright QubeTX — tikset.com
import {
  bearing,
  follow,
  gearOutline,
  gearTrain,
  shortestTurn,
  winding,
  WIND_MS,
} from "./watches/pocket.js";

const byId = (id) => document.getElementById(id);
const dial = byId("wind");
const toggle = byId("motion");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const coarse = matchMedia("(pointer: coarse)");
const rotate = (element, degrees) =>
  element.setAttribute("transform", `rotate(${degrees})`);

const wheels = [12, 18, 12].map((teeth, index) => {
  const wheel = document.createElementNS("http://www.w3.org/2000/svg", "g");
  const rim = (teeth * 4) / 3 - 6;
  wheel.innerHTML = `
    <path d="${gearOutline(teeth)}" stroke-width="1" fill="url(#brass)"/>
    <circle r="${rim}" stroke-width="1" fill="#23362d"/>
    <path d="M0 -${rim}V${rim} M-${rim} 0H${rim}" stroke="#edc37b" stroke-width="3.5"/>
    <circle r="5.5" stroke-width="1.5" fill="#f4ce76"/>
  `;
  byId("train").append(wheel);
  return (angle) =>
    wheel.setAttribute(
      "transform",
      `translate(${(index - 1) * 40} 57) rotate(${angle})`,
    );
});

const hand = { angle: new Date().getMinutes() * 6, speed: 0 };
let target = null;
let paused = reduce.matches;
let windStart = -Infinity;
let lastTime;
let frame;
let release;
let touch;
let movingCrown = false;

function render(now) {
  const date = new Date();
  const seconds = date.getSeconds() + date.getMilliseconds() / 1000;
  const minutes = date.getMinutes() + seconds / 60;
  const hours = (date.getHours() % 12) + minutes / 60;
  const dt = Math.min(0.1, (now - (lastTime ?? now)) / 1000);
  lastTime = now;
  const aim = target ?? minutes * 6;
  if (paused || !dt) {
    hand.angle += shortestTurn(hand.angle, aim);
    hand.speed = 0;
  } else follow(hand, aim, dt, target === null ? 10 : 36);

  const { turn, press, tilt } = winding((now - windStart) / WIND_MS);
  rotate(byId("local-hour"), hours * 30);
  rotate(byId("pointer-minute"), hand.angle + turn);
  rotate(byId("local-second"), seconds * 6);
  const windingNow = now - windStart < WIND_MS;
  if (windingNow || movingCrown) {
    byId("bow").setAttribute("transform", `rotate(${tilt} 0 -156)`);
    byId("crown").setAttribute("transform", `translate(0 ${press * 8})`);
    byId("flutes").setAttribute(
      "patternTransform",
      `translate(${turn / 12} 0)`,
    );
    movingCrown = windingNow;
  }
  gearTrain((hand.angle + turn) * 2 + seconds * 6).forEach((angle, i) =>
    wheels[i](angle),
  );
}

function tick(now) {
  render(now);
  if (!paused && !document.hidden) frame = requestAnimationFrame(tick);
}
function setMotion(value) {
  paused = !value;
  cancelAnimationFrame(frame);
  clearTimeout(release);
  target = null;
  windStart = -Infinity;
  lastTime = undefined;
  toggle.classList.toggle("paused", paused);
  toggle.querySelector("span").textContent = paused
    ? "Start motion"
    : "Pause motion";
  dial.disabled = paused;
  byId("hint").textContent = paused
    ? "Start motion to steer the minute hand."
    : coarse.matches
      ? "Drag the minute hand. Tap the watch to wind it."
      : "The minute hand follows your cursor. Click the watch to wind it.";
  tick(performance.now());
}

function letGo() {
  clearTimeout(release);
  target = null;
}

function steer(event) {
  if (
    paused ||
    (event.pointerType !== "mouse" && event.pointerId !== touch?.id)
  )
    return;
  const rect = dial.getBoundingClientRect();
  const angle = bearing(
    event.clientX - rect.left - rect.width / 2,
    event.clientY - rect.top - rect.height / 2,
  );
  if (angle === null) return;
  target = angle;
  clearTimeout(release);
  if (!touch) release = setTimeout(letGo, 5000);
}
function wind() {
  if (!paused && performance.now() - windStart >= WIND_MS)
    windStart = performance.now();
}

document.addEventListener("pointermove", steer);
document.documentElement.addEventListener("pointerleave", letGo);
window.addEventListener("blur", letGo);
dial.addEventListener("pointerdown", (event) => {
  if (paused || !event.isPrimary || event.button !== 0) return;
  touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
  dial.setPointerCapture(event.pointerId);
  steer(event);
});
dial.addEventListener("pointerup", (event) => {
  if (event.pointerId !== touch?.id) return;
  if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) < 8) wind();
});
dial.addEventListener("lostpointercapture", (event) => {
  if (event.pointerId === touch?.id) {
    touch = null;
    letGo();
  }
});
dial.addEventListener("click", (event) => {
  // Native keyboard and assistive activations do not send pointer events.
  if (!event.detail) wind();
});
toggle.addEventListener("click", () => setMotion(paused));
reduce.addEventListener("change", () => setMotion(!reduce.matches));
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(frame);
  letGo();
  lastTime = undefined;
  if (!document.hidden && !paused) tick(performance.now());
});
toggle.hidden = false;
setMotion(!paused);
wind();
