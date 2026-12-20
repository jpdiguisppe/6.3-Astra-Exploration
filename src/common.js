const root = document.getElementById("astra"),
  $ = (s) => root.querySelector(s);
let canvas = $("canvas");
const PI = Math.PI,
  TAU = PI * 2,
  { cos, sin, hypot, pow, floor, abs, max, min, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  mod = (v, n = 1) => v - n * floor(v / n);
const color = (c, a = 1) =>
  "rgba(" + c.map((x) => Math.round(clamp(x, 0, 255))).join(",") + "," + clamp(a) + ")";
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
  gain = (c, f) => c.map((v) => v * f);
function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function surface(w, h = w) {
  const el = document.createElement("canvas");
  el.width = Math.round(w);
  el.height = Math.round(h);
  return el.getContext("2d");
}

const ink = [4, 4, 5],
  light = [255, 255, 255],
  blue = [51, 156, 255],
  magenta = [240, 143, 192],
  violet = [173, 123, 249];
const orange = [251, 106, 34],
  gold = [255, 210, 64],
  fire = mix(mix(gold, light, 0.54), orange, 0.12);
const palette = [
  [100, 217, 173],
  [145, 175, 251],
  [246, 127, 111],
  [183, 142, 230],
  [247, 166, 81],
  [111, 199, 221],
];
const rand = seeded(812);
const grid = Float32Array.from({ length: 65536 }, rand);
function noise(x, y) {
  let ix = floor(x),
    iy = floor(y),
    u = x - ix,
    v = y - iy;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  let p = (iy & 255) * 256,
    q = ((iy + 1) & 255) * 256,
    a = ix & 255,
    b = (ix + 1) & 255;
  return (grid[p + a] * (1 - u) + grid[p + b] * u) * (1 - v) + (grid[q + a] * (1 - u) + grid[q + b] * u) * v;
}
function clouds(x, y, n = 5) {
  let value = 0,
    s = 0.52;
  for (let i = 0; i < n; i++) {
    value += s * noise(x, y);
    const t = 1.66 * x + 1.26 * y + 81;
    y = 1.66 * y - 1.26 * x - 39;
    x = t;
    s *= 0.493;
  }
  return value;
}
function circle(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
function glow(c, x, y, r, col, opacity, steep = false) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [p, a] of steep
    ? [
        [0, 1],
        [0.08, 0.65],
        [0.2, 0.28],
        [0.5, 0.075],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.36, 0.5],
        [0.7, 0.136],
        [1, 0],
      ])
    g.addColorStop(p, color(col, a * opacity));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function spark(c, x, y, r, col, opacity) {
  const fade = color(col, 0);
  for (const axis of [0, 1]) {
    const l = axis ? r * 0.77 : r;
    const g = c.createLinearGradient(x - axis * l, y - (1 - axis) * l, x + axis * l, y + (1 - axis) * l);
    g.addColorStop(0, fade);
    g.addColorStop(0.5, color(col, opacity));
    g.addColorStop(1, fade);
    c.fillStyle = g;
    if (axis) c.fillRect(x - l, y - 0.46, l * 2, 0.92);
    else c.fillRect(x - 0.46, y - l, 0.92, l * 2);
  }
  circle(c, x, y, max(0.7, r * 0.105), color(light, opacity));
}
let W = 1,
  H = 1,
  D = 1,
  renderer,
  focusedWorld = -1,
  hover = -2,
  drag = null,
  sceneTime = 0,
  prevTime = 0;
const names = ["E5", "B4", "G4", "D4", "A3", "E2"],
  loops = [2, 3, 4, 6, 8, 12];
const labels = ["Jade", "Frost", "Ember", "Iris", "Rings", "Tide"];
const vec = (x = 0, y = 0, z = 0) => [x, y, z],
  plus = (a, b) => a.map((v, i) => v + b[i]),
  sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = (a) => hypot(...a),
  unit = (a) => gain(a, 1 / max(0.00001, len(a)));
const cam = { eye: [0, 0, 30], fwd: [0, 0, -1], right: [1, 0, 0], up: [0, 1, 0], zoom: 1 };
function project(pos) {
  const v = sub(pos, cam.eye),
    z = dot(v, cam.fwd),
    s = cam.zoom / max(z, 0.0001);
  return [W * 0.5 + dot(v, cam.right) * s, H * 0.5 - dot(v, cam.up) * s, z];
}
const bodies = loops.map((period, i) => ({
  period,
  i,
  hit: [1.5, 0.5, 1, 3.5, 2, 0][i],
  angle: 0,
  r: [0.51, 0.73, 0.91, 1.04, 1.46, 1.23][i],
  d: [4.5, 6.65, 8.85, 11.1, 14.45, 18][i],
  pulse: -20,
  last: -100,
  pos: vec(),
}));
const sunBody = { i: -1, pos: vec(), r: 1.77, d: 0, pulse: -20, angle: 0 },
  objects = [sunBody, ...bodies];
function updateBodies() {
  for (const p of bodies) {
    if (!drag?.moved || drag.p !== p) p.angle = TAU * mod((beat - p.hit) / p.period);
    p.pos = [p.d * cos(p.angle), 0, p.d * sin(p.angle)];
  }
}
