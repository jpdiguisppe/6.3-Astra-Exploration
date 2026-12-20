// The player's position is the outward unit normal, independent of elevation.
// Keeping a transported tangent frame makes a straight course cross either pole.
const worldRadii = [260, 305, 345, 380, 480, 420];
const landingSite = { name: "Landing site", n: [0, 1, 0] };
function tangentEast(g) {
  const a = g.north,
    b = g.n;
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function arcDistance(g, target) {
  // Half-angle from the lengths of the two chords stays precise near 0 and π.
  return 2 * g.R * Math.atan2(len(sub(g.n, target.n)), len(plus(g.n, target.n)));
}
function course(g, target) {
  const east = dot(tangentEast(g), target.n),
    north = dot(g.north, target.n);
  // At the antipode, any heading reaches the target.
  return hypot(east, north) < 1e-10 ? g.yaw : Math.atan2(east, north);
}
function relocate(g, n) {
  // Parallel transport along the short arc from g.n to n.
  const tilt = dot(g.north, n) / (1 + dot(g.n, n));
  g.north = unit(sub(g.north, gain(plus(g.n, n), tilt)));
  g.n = n;
}
function avoidObstacles(g, n) {
  // Only refresh the nearby collision list after travelling four metres.
  if (!g.anchor || dot(n, g.anchor) < Math.cos(4 / g.R)) {
    g.anchor = n;
    g.nearby = g.scenery.obstacles.filter((obj) => dot(n, obj.n) > Math.cos((obj.r + 6) / g.R));
  }
  for (const obj of g.nearby) {
    const arc = (obj.r + 0.32) / g.R,
      c = dot(n, obj.n);
    if (c >= Math.cos(arc)) {
      const out = sub(n, gain(obj.n, c));
      // A vertical glide descent can hit the exact centre of a prop.
      const dir = len(out) < 1e-5 ? unit(sub(g.north, gain(obj.n, dot(g.north, obj.n)))) : unit(out);
      n = unit(plus(gain(obj.n, cos(arc)), gain(dir, sin(arc))));
    }
  }
  return n;
}
function travel(g, distance) {
  const steps = g.gliding ? 1 : max(1, Math.ceil(distance / 0.25));
  const arc = distance / (g.R * steps),
    heading = Math.atan2(g.dx, g.dz);
  for (let k = 0; k < steps; k++) {
    const d = plus(gain(g.north, cos(heading)), gain(tangentEast(g), sin(heading)));
    const n = unit(plus(gain(g.n, cos(arc)), gain(d, sin(arc))));
    relocate(g, g.gliding ? n : avoidObstacles(g, n));
  }
}
