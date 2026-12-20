const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const source = ["common", "planet-frame"]
  .map((name) => readFileSync(join(__dirname, "..", "src", name + ".js"), "utf8"))
  .join("\n");
const { planetFrame, unit, dot, labels } = new Function(
  "document",
  source + "\nreturn { planetFrame, unit, dot, labels };",
)({ getElementById: () => ({ querySelector() {} }) });

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + " differs from " + b);
const same = (a, b) => a.forEach((x, j) => near(x, b[j]));
const turn = Math.PI * 2;

// Independent reference for the original GPU's equirectangular lookup.
const poles = [
  [-0.29, 0.93, 0.18],
  [0.12, 0.95, 0.16],
  [-0.32, 0.94, -0.08],
  [0.22, 0.96, 0.03],
  [0.36, 0.84, -0.11],
  [0.16, 0.96, 0.32],
].map(unit);
function reference(i, seconds, v) {
  const y = poles[i],
    x = unit(cross(y, [0, 0, 1])),
    z = cross(x, y);
  const spin = seconds * 0.009 * (1 + 0.19 * (i % 3)) + i * 0.147;
  return [0.5 + Math.atan2(dot(v, x), -dot(v, z)) / turn + spin, 0.5 - Math.asin(dot(v, y)) / Math.PI];
}

for (const [i, name] of labels.entries()) {
  test(name + " preserves the camera basis and arbitrary offsets in both directions", () => {
    for (const time of [0, 1.7, 451.081, 27018]) {
      const { toLocal, toSpace } = planetFrame(i, time);
      const a = [4, -1.2, 7],
        b = [-2.3, 0.002, 8.1];
      same(toSpace(toLocal(a)), a);
      same(toLocal(toSpace(b)), b);
      same(cross(toLocal(a), toLocal(b)), toLocal(cross(a, b)));
      near(dot(toLocal(a), toLocal(b)), dot(a, b));
      same(toLocal(poles[i]), [0, 0, -1]);
      same(
        toSpace([0, 0, 1]),
        poles[i].map((x) => -x),
      );
    }
  });

  test(name + " keeps the aimed terrain point on its texture as the world spins", () => {
    for (const time of [0, 0.125, 86.2, 8723.5]) {
      const f = planetFrame(i, time);
      for (const [x, y, z] of [
        [0, 1, 0],
        [-1, 0, 0],
        [1, 0, 0],
        unit([-1e-8, -1, 0.3]),
        unit([1e-8, -1, 0.3]),
        unit([0.72, 0.31, 7]),
        unit([-3, 0.05, -4]),
      ]) {
        const aimed = f.toSpace([x, y, z]);
        const [u, v] = reference(i, time, aimed);
        const delta = u - (0.5 + Math.atan2(-x, y) / turn);
        near(delta, Math.round(delta));
        near(v, 0.5 + Math.asin(z) / Math.PI);
        // Same dot products as GLSL's row-vector times the texture matrix.
        same([dot(aimed, f.textureX), dot(aimed, f.axis), dot(aimed, f.textureZ)], [-x, -z, -y]);
        const later = planetFrame(i, time + 15);
        const movingPoint = later.toSpace(f.toLocal(aimed));
        same(later.toLocal(movingPoint), [x, y, z]);
      }
    }
  });
}
