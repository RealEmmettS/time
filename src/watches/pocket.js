// Copyright QubeTX — tikset.com

// Dial angles turn clockwise from twelve. Inside the pivot the direction
// is undefined, so retain the last bearing instead of flipping the hand.
export function bearing(x, y) {
  if (Math.hypot(x, y) < 4) return null;
  return (Math.atan2(x, -y) * 180) / Math.PI;
}

export function shortestTurn(from, to) {
  const delta = (to - from) % 360;
  return delta > 180 ? delta - 360 : delta < -180 ? delta + 360 : delta;
}

// The minute hand is a sprung follower. Integrate the critically damped
// response analytically so the feel doesn't depend on the display frame rate.
export function follow(state, target, dt, rate) {
  const error = -shortestTurn(state.angle, target);
  const c = state.speed + rate * error;
  const decay = Math.exp(-rate * dt);
  state.angle += (error + c * dt) * decay - error;
  state.speed = (state.speed - rate * c * dt) * decay;
}

export const WIND_MS = 1180;

export function winding(t) {
  if (t >= 1 || t <= 0) return { turn: 0, press: 0, tilt: 0 };
  const press = Math.sin(Math.PI * Math.min(1, t / 0.26)) ** 2;
  const travel = Math.max(0, (t - 0.09) / 0.91);
  const turn = 360 * (1 - (1 - travel) ** 4 * (1 + 4 * travel));
  const tilt = Math.sin(5 * Math.PI * t) * 16 * (1 - t) ** 2;
  return { turn: turn - 12 * press, press, tilt };
}

// Shared tooth pitch and a half-tooth phase offset keep neighboring wheels
// engaged as the central wheel drives both smaller wheels in reverse.
export function gearTrain(rotation) {
  return [-rotation * 1.5 + 15, rotation, -rotation * 1.5 + 15];
}

export function gearOutline(teeth) {
  const radius = teeth * (4 / 3);
  const points = [];
  for (let i = 0; i < teeth; ++i) {
    for (const [offset, height] of [
      [-0.34, -2.5],
      [-0.17, 2],
      [0.17, 2],
      [0.34, -2.5],
    ]) {
      const angle = ((i + offset) * Math.PI * 2) / teeth;
      const r = radius + height;
      points.push(
        [r * Math.cos(angle), r * Math.sin(angle)]
          .map((x) => x.toFixed(2))
          .join(","),
      );
    }
  }
  return "M" + points.join("L") + "Z";
}
