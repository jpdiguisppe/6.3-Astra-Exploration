// Authored as eight-note phrases. Each pair is a lateral and vertical
// position in the flight corridor. An arc runs along the planet's meridian.
const movements = [
  {
    world: 4,
    name: "Sunfall",
    speed: 44,
    radius: 13,
    phrase: [0, 2, 3, 4, 3, 2, 1, 0],
    line: [
      [0, 0],
      [-13, 0],
      [-19, 1],
      [0, 0],
      [17, 0],
      [13, 9],
      [0, 12],
      [-13, 5],
      [-17, -7],
      [0, -11],
      [17, -7],
      [22, 4],
      [9, 12],
      [-8, 10],
      [-19, 1],
      [-7, -8],
      [11, -10],
      [18, 5],
      [6, 13],
      [-10, 8],
      [-21, -2],
      [-9, -11],
      [9, -7],
      [0, 0],
    ],
  },
  {
    world: 0,
    name: "Canopy Waltz",
    speed: 47,
    radius: 12,
    phrase: [2, 4, 5, 3, 1, 4, 3, 2],
    line: [
      [0, 0],
      [12, 4],
      [22, 9],
      [7, 12],
      [-12, 4],
      [-23, -7],
      [-6, -12],
      [10, -6],
      [23, 4],
      [11, 13],
      [-7, 9],
      [-21, 1],
      [-18, -12],
      [3, -6],
      [18, 7],
      [5, 13],
      [-12, 2],
      [-22, -7],
      [1, -10],
      [22, -9],
      [12, 6],
      [-8, 12],
      [-18, -3],
      [0, 0],
    ],
  },
  {
    world: 1,
    name: "Polar Drift",
    speed: 49,
    radius: 11.5,
    phrase: [5, 3, 6, 5, 4, 1, 0, 2],
    line: [
      [0, 0],
      [-9, 9],
      [-16, -7],
      [-2, -11],
      [13, 4],
      [19, 12],
      [4, -6],
      [-10, -12],
      [-21, 1],
      [-5, 12],
      [14, 3],
      [20, -11],
      [0, -7],
      [-19, -12],
      [-10, 7],
      [4, 14],
      [20, 1],
      [11, -12],
      [-6, 4],
      [-19, 10],
      [-6, -7],
      [12, -11],
      [18, 9],
      [0, 0],
    ],
  },
  {
    world: 2,
    name: "Cinder Rush",
    speed: 54,
    radius: 11,
    phrase: [0, 0, 2, 0, 4, 3, 2, 1],
    line: [
      [0, 0],
      [17, 6],
      [6, -7],
      [-16, -9],
      [-21, 8],
      [3, 12],
      [22, 3],
      [9, -11],
      [-13, -3],
      [-20, 11],
      [3, 8],
      [20, -9],
      [0, -13],
      [-22, -2],
      [1, 9],
      [21, 8],
      [14, -12],
      [-8, -8],
      [-22, 10],
      [1, 10],
      [23, -2],
      [0, -11],
      [-19, 8],
      [0, 1],
    ],
  },
  {
    world: 3,
    name: "Afterimage",
    speed: 52,
    radius: 10.5,
    phrase: [4, 6, 5, 7, 3, 5, 4, 2],
    line: [
      [0, 0],
      [-11, 10],
      [7, 8],
      [22, 0],
      [6, -10],
      [-10, -10],
      [-21, 3],
      [-6, 11],
      [12, 3],
      [18, -10],
      [-3, -12],
      [-16, 4],
      [0, 11],
      [17, 3],
      [3, -12],
      [-20, -6],
      [-14, 11],
      [8, 12],
      [21, -5],
      [3, -12],
      [-18, 2],
      [-4, 12],
      [14, -6],
      [0, 0],
    ],
  },
  {
    world: 5,
    name: "Undertow",
    speed: 56,
    radius: 10.5,
    phrase: [2, 4, 6, 5, 3, 1, 2, 0],
    line: [
      [0, 0],
      [14, 9],
      [20, -10],
      [-3, -5],
      [-21, 10],
      [-13, -10],
      [7, -11],
      [21, 7],
      [2, 14],
      [-20, 2],
      [-5, -12],
      [17, 4],
      [3, 13],
      [-18, 0],
      [-4, -12],
      [16, -6],
      [23, 11],
      [0, 7],
      [-20, -9],
      [0, -13],
      [20, -3],
      [8, 12],
      [-14, 9],
      [0, 0],
    ],
  },
];
const flightNotes = [52, 55, 57, 59, 62, 64, 67, 69, 71, 74, 76];
const gateSpacing = 72,
  firstGate = 80,
  flightLimit = [29, 17],
  passMark = 14;
function newFlight(index) {
  const route = movements[index];
  return {
    route,
    index,
    distance: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    focus: 1,
    phase: "ready",
    hits: 0,
    perfect: 0,
    chain: 0,
    longest: 0,
    points: 0,
    history: [],
    elapsed: 0,
    boost: 0,
    slowing: false,
    gates: route.line.map(([x, y], k) => ({
      x,
      y,
      at: firstGate + gateSpacing * k,
      k,
      note: flightNotes[route.phrase[k % 8] + [2, 3, 2][floor(k / 8)]],
      drift: k < 2 ? 0 : [0, 0, 5, 0, 6, 4][index],
      radius: route.radius,
    })),
  };
}
function gateCenter(gate, distance) {
  const t = (distance - gate.at) * 0.034 + gate.k * 2.16;
  return { x: gate.x + gate.drift * sin(t), y: gate.y + gate.drift * 0.66 * cos(t) };
}
function flightMedal(hits) {
  return hits === 24 ? 3 : hits >= 20 ? 2 : hits >= passMark ? 1 : 0;
}
function checkGate(r, gate, x, y) {
  const target = gateCenter(gate, gate.at);
  const miss = hypot(x - target.x, y - target.y) / gate.radius;
  const grade = miss <= 0.39 ? 2 : miss <= 1 ? 1 : 0;
  r.history.push(grade);
  r.chain = grade ? r.chain + 1 : 0;
  r.longest = max(r.longest, r.chain);
  r.hits += Number(grade > 0);
  r.perfect += Number(grade === 2);
  r.focus = clamp(r.focus + [0, 0.085, 0.21][grade]);
  const points = grade
    ? Math.round((grade === 2 ? 200 : 100) * (1 + min(10, r.chain - 1) * 0.1) * (1 + 0.5 * r.boost))
    : 0;
  r.points += points;
  return { gate, grade, points, target };
}
// Use small integration steps and intersect each gate at the crossing point.
// Steering stays responsive in focus. It slows the world, not the controls.
function flyCourse(r, input, dt, crossed) {
  if (r.phase !== "flying") return;
  const steps = Math.ceil(dt * 120);
  for (let k = 0; k < steps; k++) {
    const h = dt / steps;
    const x = r.x,
      y = r.y,
      s = r.distance;
    r.elapsed += h;
    r.slowing = !!input.focus && r.focus > 0;
    if (r.slowing) r.focus = max(0, r.focus - h * 0.25);
    r.boost += ((!r.slowing && input.boost ? 1 : 0) - r.boost) * (1 - Math.exp(-h * 6));
    r.speed = r.route.speed * (r.slowing ? 0.34 : 1 + r.boost * 0.52);
    r.distance += r.speed * h;
    const steer = (axis, pos) =>
      input.target ? clamp((input.target[axis] - pos) * 0.19, -1, 1) : input[axis] || 0;
    const response = 1 - Math.exp(-h * 13);
    r.vx += (steer("x", x) * 36 - r.vx) * response;
    r.vy += (steer("y", y) * 28 - r.vy) * response;
    r.x = clamp(x + r.vx * h, -flightLimit[0], flightLimit[0]);
    r.y = clamp(y + r.vy * h, -flightLimit[1], flightLimit[1]);
    const g = r.gates[r.history.length];
    if (g && r.distance >= g.at) {
      const u = (g.at - s) / (r.distance - s);
      crossed(checkGate(r, g, x + u * (r.x - x), y + u * (r.y - y)));
    }
    if (r.distance > r.gates.at(-1).at + 48) {
      r.phase = "finished";
      break;
    }
  }
}
function trackFrame(s, x, R) {
  const a = s / R,
    b = x / R;
  return { n: [sin(b), cos(a) * cos(b), -sin(a) * cos(b)], north: [0, -sin(a), -cos(a)] };
}
// Interpolate the upper envelope of the terrain. Both gate placement and
// camera use it, so mountains lift the route without hiding a low gate.
function surveyTrack(r, g) {
  const heights = [];
  const extent = r.gates.at(-1).at + 250;
  for (let s = -120; s <= extent; s += 8) {
    let peak = 0;
    for (let x = -32; x <= 32; x += 8) peak = max(peak, g.terrain.height(trackFrame(s, x, g.R).n));
    heights.push(peak);
  }
  const levels = heights.map((v, k) => {
    for (let j = max(0, k - 10); j <= min(k + 10, heights.length - 1); j++)
      v = max(v, heights[j] - abs(j - k) * 1.8);
    return v;
  });
  r.height = (s) => {
    const u = (s + 120) / 8,
      base = floor(u),
      f = u - base;
    const at = (j) => levels[clamp(base + j, 0, levels.length - 1)];
    return (
      33 +
      (0.25 * at(-1) + 0.5 * at(0) + 0.25 * at(1)) * (1 - f) +
      (0.25 * at(0) + 0.5 * at(1) + 0.25 * at(2)) * f
    );
  };
}
