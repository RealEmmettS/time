// Copyright QubeTX — tikset.com

// The dial is seated at OPEN. The return has its own choreography, ending at REST.
export const OPEN = 920;
export const REST = OPEN + 940;
const rad = Math.PI / 180;
export function smooth(value) {
  const f = Math.min(1, Math.max(value, 0));
  return f * f * (3 - 2 * f);
}
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const move = (a, b, s) => plus(a, times(b, s));
const basis = (z, y, x) => {
  const c = Math.cos(z * rad),
    s = Math.sin(z * rad),
    u = Math.cos(y * rad),
    v = Math.sin(y * rad),
    a = Math.cos(x * rad),
    b = Math.sin(x * rad);
  return [
    [c * u, s * u, -v],
    [c * v * b - s * a, s * v * b + c * a, u * b],
    [c * v * a + s * b, s * v * a - c * b, u * a],
  ];
};
const mx = (u, v, o) =>
  "matrix(" +
  [u[0], u[1], v[0], v[1], o[0], o[1]]
    .map((n) => Number(n.toFixed(7)))
    .join(" ") +
  ")";
const pt = (p) => p[0].toFixed(3) + " " + p[1].toFixed(3);

export function positionCase(parts, t) {
  const transform = (id, value) => parts[id].setAttribute("transform", value);
  const at = (start, duration) => smooth((t - start) / duration);
  const arc = (a, d) => {
    const f = (t - a) / d;
    return f > 0 && f < 1 ? Math.sin(f * Math.PI) ** 2 : 0;
  };
  const go = (a, b, c, d) => at(a, b) - at(OPEN + c, d);

  const pin = go(5, 130, 670, 153);
  const takeup = go(54, 148, 538, 197);
  const pull = go(113, 191, 481, 218);
  const lift = go(156, 525, 60, 489);
  const inBow = arc(127, 518),
    outBow = arc(OPEN + 14, 484);
  const rebound = arc(575, 196) - 0.17 * arc(771, 156);
  const lock = arc(OPEN + 733, 134) - 0.18 * arc(OPEN + 867, 71);
  const tension = arc(2, 190) - 0.48 * arc(OPEN + 519, 209);
  const twist = -11.5 * lift - 11.4 * inBow + 3.6 * outBow - 1.18 * rebound;
  const pitch =
    61 * (1 - go(298, 393, 0, 329)) + 0.9 * arc(188, 231) - 4.2 * rebound;
  const yaw =
    -10.8 * arc(172, 420) +
    5.1 * arc(501, 237) +
    8.2 * arc(OPEN + 6, 375) -
    2.1 * arc(OPEN + 396, 191);
  // Project the edges of a rigid case and its hinge axes from one pose.
  const [U, V, N] = basis(twist, yaw, pitch);
  const hinge = 24.65,
    depth = -2.65;
  const length = 62,
    restAngle = 26;
  const rest = 34.5 - length * Math.cos(restAngle * rad);
  // The near spring bar is the moving fulcrum. The mass above it turns later.
  const low = [
    50 -
      17.34 * lift +
      1.18 * inBow -
      4.3 * outBow +
      0.62 * rebound -
      0.35 * tension,
    rest +
      (58.66 - rest) * lift +
      0.96 * rebound -
      1.18 * tension -
      0.65 * lock,
    0,
  ];
  const base = move(low, V, -hinge),
    high = move(base, V, -hinge);
  const centre = move(base, N, -depth);
  const plate = (id, d) => transform(id, mx(U, V, move(centre, N, d)));
  plate("lugMount", depth);
  plate("caseBack", -5.65);
  plate("caseMid", -4.2);
  plate("caseEdge", -2.14);
  plate("buttons", -2.15);
  plate("movement", 0);
  // Fixed material coordinates on two independent 3D strips. Each segment is 1/2 unit.
  const strip = (name, origin, sign) => {
    const top = sign < 0;
    let P = origin;
    const frames = [];
    function frame(s) {
      const f = s / length;
      const w = smooth((f - 0.055) / 0.86);
      // Delay the bend along the leather, keeping the stitches at fixed material distances.
      const lag = s * 1.63;
      const flex = arc(129 + lag, 445),
        release = arc(OPEN + 3 + lag, 398);
      const torque = arc(340 + lag, 339) - arc(OPEN + 97 + lag, 360);
      const pullThrough = arc(50 + lag, 290) - arc(OPEN + 444 + lag, 269);
      const bow = flex - release;
      const far = top
        ? -4.6 * lift + 6 * bow
        : 7.6 * lift + 6 * flex - 2.3 * release;
      const run =
        twist +
        (far - twist) * w +
        (top ? 6.2 : -5.7) * Math.sin(Math.PI * w) * torque;
      const bank =
        yaw * (1 - w) + (top ? -9.7 : 8.5) * Math.sin(Math.PI * w) * bow;
      const baseAngle = top ? -22 : restAngle;
      const hang = top
        ? baseAngle * (1 - lift) + 32 * flex - 12 * release
        : restAngle * (1 - lift) - 20.2 * flex + 8.3 * release;
      const wrap = top
        ? 16 * flex - 10.4 * release
        : 10.5 * flex - 4.4 * release;
      const slope =
        hang +
        wrap * (1 - w) +
        Math.sin(Math.PI * w) * (top ? 12 : -10) * bow -
        5.1 * pullThrough +
        3.6 * arc(615 + lag, 235);
      return basis(run, bank, slope);
    }
    for (let j = 0; j <= length * 2; j++) {
      const s = j * 0.5;
      const [axis, tan, normal] = frame(s);
      const half =
        11.56 + (top ? 0.38 : 1.34) * smooth((s - 5) / (length - 10));
      frames.push({ P, axis, tan, normal, half });
      if (j < length * 2) P = move(P, frame(s + 0.25)[1], 0.5 * sign);
    }
    function knot(i, f, d = 0) {
      const { P, axis, normal, half } = frames[i];
      return move(move(P, axis, f * half), normal, d);
    }
    function edge(f, d = 0, a = 0, b = length * 2) {
      const path = [];
      for (let i = a; i < b; i += 4) path.push(pt(knot(i, f, d)));
      path.push(pt(knot(b, f, d)));
      return path;
    }
    const draw = (label, path) =>
      parts[name + "-" + label].setAttribute("d", path);
    const closed = (a, b) =>
      "M" + a.join("L") + "L" + b.reverse().join("L") + "Z";
    draw("side", closed(edge(-1, -1.5), edge(1, -1.5)));
    draw("body", closed(edge(-1), edge(1)));
    draw("glint", "M" + edge(-0.902, 0, 5).join("L"));
    draw("trim", "M" + edge(0.916, 0, 5).join("L"));
    const stitches = [];
    for (let j = 12; j <= length * 2 - 4; j += 8)
      for (const f of [-0.784, 0.784])
        stitches.push(
          "M" +
            pt(knot(j, f)) +
            "L" +
            pt(knot(j + 2, f)) +
            "L" +
            pt(knot(j + 4, f)),
        );
    draw("stitches", stitches.join(""));
    draw("welt", closed(edge(-0.978, 0, 0, 6), edge(0.978, 0, 0, 6)));
    const across = (j, w) => "M" + pt(knot(j, -w)) + "L" + pt(knot(j, w));
    draw("seam", across(9, 0.92));
    draw("reflex", across(4, 0.83));
    return frames[frames.length - 1];
  };
  strip("upper", high, -1);
  const tail = strip("lower", low, 1);
  // The buckle follows the leather end. Pin, frame and leather tail have distinct pivots.
  const tilt = go(65, 220, 503, 208),
    catchup = go(148, 194, 451, 223);
  const hingeRoll = arc(40, 269) - arc(OPEN + 506, 203);
  const bx = tail.axis,
    by = tail.tan;
  const flat = 1 / Math.cos(restAngle * rad);
  transform("buckle", mx(bx, times(by, flat - (flat - 1) * lift), tail.P));
  transform("keeper", "rotate(" + (-6.6 * tilt + 1.5 * lock) + " 98 98)");
  const slide =
    21.5 * pull - 36 * go(302, 233, 130, 288) - 2.1 * lock - 1.32 * arc(0, 125);
  transform(
    "leather",
    "translate(" +
      slide +
      " " +
      -slide +
      ") rotate(" +
      -3.6 * catchup +
      " 84 107)",
  );
  transform(
    "hinge",
    "translate(91 109) rotate(45) scale(1 " +
      (1 - 0.26 * tilt - 0.038 * hingeRoll) +
      ") rotate(-45) translate(-91 -109)",
  );
  transform("tongue", "rotate(" + (56 * pin - 5.1 * lock) + " 120 76)");
  transform("loops", "rotate(" + -1.86 * pull + " 77 116)");
  transform("fixedLoop", "translate(" + -0.62 * tilt + " " + 0.62 * tilt + ")");
  const slip = 2.35 * takeup - 1.37 * catchup + 0.67 * lock;
  transform(
    "freeLoop",
    "translate(" +
      slip +
      " " +
      -slip +
      ") rotate(" +
      -2.2 * hingeRoll +
      " 61 130)",
  );
}
