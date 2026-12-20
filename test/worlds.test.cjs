const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

// Load the game's classic scripts together, with no browser, storage or audio.
const source = ["horizon", "terrain", "scenery", "explore"]
  .map((name) => readFileSync(join(__dirname, "..", "src", name + ".js"), "utf8"))
  .join("\n");

const session = new Function(`
  'use strict';
  const { sin, cos, hypot, sqrt, min, max } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  const keys = new Set(['KeyW']), sheet = { open: false }, playing = false;
  const localStorage = { getItem: () => null, setItem() {} };
  const $ = () => ({ addEventListener() {} });
  function updateRecords() {}
  function notify() {}
  ${source}
  return { land(i) { enterGround(i); return ground; }, walkSurface, discovered, markers };
`);

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const face = (player, target) => Math.atan2(target.x - player.x, player.z - target.z);
const bytes = (mesh) => Buffer.from(mesh.buffer, mesh.byteOffset, mesh.byteLength);

for (const [i, name] of ["Jade", "Frost", "Ember", "Iris", "Rings", "Tide"].entries()) {
  test(name + " generates repeatably and its landmark is reachable on foot", () => {
    const game = session();
    const first = game.land(i);
    const player = game.land(i);
    const { mesh, obstacles, landmark } = player.scenery;

    for (let x = -155; x <= 155; x += 5) {
      for (let z = -155; z <= 155; z += 5) {
        if (Math.hypot(x, z) > 155) continue;
        const h = player.terrain.height(x, z);
        assert.ok(Number.isFinite(h), "Invalid height at " + [x, z]);
        assert.equal(h, first.terrain.height(x, z));
      }
    }

    // Each vertex packs position, color, normal and energy into ten floats.
    assert.ok(mesh instanceof Float32Array && mesh.length > 0);
    assert.equal(mesh.length % 30, 0, "Incomplete triangle");
    assert.ok(mesh.every(Number.isFinite));
    assert.ok(bytes(mesh).equals(bytes(first.scenery.mesh)), "Scenery changed on repeat landing");
    assert.deepEqual(obstacles, first.scenery.obstacles);
    assert.ok(obstacles.length > 0);
    for (const obj of obstacles) {
      assert.ok([obj.x, obj.z, obj.r].every(Number.isFinite) && obj.r > 0);
      assert.ok(distance(player, obj) > obj.r, "Landing inside an obstacle");
    }

    assert.equal(landmark.name, game.markers[i]);
    assert.ok(distance(player, landmark) > 10);
    player.yaw = face(player, landmark);
    for (let n = 0; n < 600 && !game.discovered.has(i); n++) game.walkSurface(1 / 60);
    assert.deepEqual([...game.discovered], [i]);
    assert.ok(distance(player, landmark) <= 10);

    // Approach a real obstacle head-on. A free walker would cross its centre.
    Object.assign(player, { x: 0, z: 0, dx: 0, dz: 0 });
    const clearance = (obj) => distance(player, obj) - obj.r;
    const nearest = obstacles.reduce((a, b) => (clearance(a) < clearance(b) ? a : b));
    player.yaw = face(player, nearest);
    const start = distance(player, nearest);
    for (let n = 0; n < 60 * (start / 4.9 + 1); n++) {
      game.walkSurface(1 / 60);
      assert.ok(distance(player, nearest) > nearest.r, "Walked through solid scenery");
    }
    assert.ok(distance(player, nearest) < nearest.r + 0.5, "Never reached the obstacle");
  });
}
