const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const source = ["globe", "terrain"]
  .map((name) => readFileSync(join(__dirname, "..", "src", name + ".js"), "utf8"))
  .join("\n");
const { createTerrain, worldRadii } = new Function(source + "\nreturn {createTerrain, worldRadii};")();
const stride = 8; // XYZ, elevation, normal XYZ, ambient occlusion

test("the sphere is closed and adjacent triangles share oppositely wound edges", () => {
  // All planets use the same cube topology. Check every edge on the smallest.
  const { vertices, indices } = createTerrain(0, null, worldRadii[0]);
  const count = vertices.length / stride;
  const edges = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices[t + j],
        b = indices[t + ((j + 1) % 3)];
      assert.ok(a !== b && a < count && b < count);
      const key = Math.min(a, b) * count + Math.max(a, b);
      const direction = a < b ? 1 : -1;
      if (edges.has(key)) {
        assert.equal(edges.get(key), -direction, "Repeated or reversed triangle");
        edges.set(key, 0);
      } else edges.set(key, direction);
    }
  }
  for (const edge of edges.values()) assert.equal(edge, 0, "Open edge in the sphere");
  assert.equal(count - edges.size + indices.length / 3, 2, "Unexpected Euler characteristic");
});

for (const [i, radius] of worldRadii.entries()) {
  test(`world ${i}: walking heights follow the rendered mesh through every seam`, () => {
    const { vertices, indices, height } = createTerrain(i, null, radius);
    assert.ok(vertices.every(Number.isFinite));

    // Triangle centres catch errors that querying only grid vertices would miss.
    for (let t = 0; t < indices.length; t += 3 * 61) {
      const a = stride * indices[t],
        b = stride * indices[t + 1],
        c = stride * indices[t + 2];
      const centre = [0, 1, 2].map((k) => (vertices[a + k] + vertices[b + k] + vertices[c + k]) / 3);
      const distance = Math.hypot(...centre);
      const elevation = height(centre.map((x) => x / distance));
      assert.ok(Math.abs(radius + elevation - distance) < 1e-5, "Ground differs from triangle " + t / 3);
    }

    // Make each of the two adjoining charts dominant in turn. The end
    // samples also check all eight corners where three charts meet.
    for (let axis = 0; axis < 3; axis++) {
      const other = (axis + 1) % 3;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          for (let step = -32; step <= 32; step++) {
            const sample = (dominant) => {
              const p = [step / 32, step / 32, step / 32];
              p[axis] = a;
              p[other] = b;
              p[dominant] *= 1 + 1e-9;
              const length = Math.hypot(...p);
              return height(p.map((x) => x / length));
            };
            assert.ok(Math.abs(sample(axis) - sample(other)) < 1e-5, "Height jump at a chart boundary");
          }
        }
    }
  });
}
