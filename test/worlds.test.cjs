const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

// Use the same classic scripts, steering, gravity, and scenery as the game.
const source = ["common", "horizon", "terrain", "scenery", "globe", "explore", "atlas"]
  .map((name) => readFileSync(join(__dirname, "..", "src", name + ".js"), "utf8"))
  .join("\n");
const session = new Function(
  "saved",
  `
  'use strict';
  const element = { addEventListener() {}, setAttribute() {}, focus() {} };
  const document = { getElementById: () => ({querySelector: () => element}) };
  const keys = new Set(), sheet = { open: false }, playing = false;
  const localStorage = { getItem: () => saved, setItem() {} };
  const reduced={matches:false};
  function updateRecords() {}
  function notify() {}
  function wake() {}
  ${source}
  renderer={}; W=1400; H=800;
  return {
    land(i) { enterGround(i); ground.altitude=0; return ground; },
    walkSurface,discovered,course,arcDistance,aimAt,toggleGlide,keys,siteId,
    landingSite, dot,surfaceView,chartPoint,chartNormal,labels
  };
`,
);
const bytes = (mesh) => Buffer.from(mesh.buffer, mesh.byteOffset, mesh.byteLength);
const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, a + " differs from " + b);
const game = session();

test("original discovery IDs survive the addition of more landmarks", () => {
  const s = session("[0,2,5,6,23,24,-1]");
  assert.deepEqual([...s.discovered], [0, 2, 5, 6, 23]);
  for (let i = 0; i < 6; i++) assert.equal(s.siteId(i, 0), i);
});

for (const [i, name] of game.labels.entries()) {
  test(name + " has repeatable scenery, a walkable first landmark and solid obstacles", () => {
    const s = session(),
      first = s.land(i),
      p = s.land(i);
    const { mesh, obstacles, landmark, sites } = p.scenery;
    assert.ok(mesh instanceof Float32Array && mesh.length > 0);
    assert.equal(mesh.length % 30, 0, "Incomplete triangle");
    assert.ok(mesh.every(Number.isFinite));
    assert.ok(bytes(mesh).equals(bytes(first.scenery.mesh)), "Scenery changed on repeat landing");
    assert.deepEqual(obstacles, first.scenery.obstacles);
    assert.ok(obstacles.length > 0);
    for (const obj of obstacles) {
      close(Math.hypot(...obj.n), 1);
      assert.ok(obj.r > 0 && s.arcDistance(p, obj) > obj.r + 0.32);
    }
    assert.equal(sites.length, 4);
    assert.ok(s.arcDistance(p, sites[3]) > 2 * p.R);
    assert.ok(s.arcDistance(p, landmark) > 10);
    s.aimAt(landmark);
    s.keys.add("KeyW");
    for (let k = 0; k < 600 && !s.discovered.has(i); k++) s.walkSurface(1 / 60);
    assert.deepEqual([...s.discovered], [i]);
    assert.ok(s.arcDistance(p, landmark) <= 10);
    const clearance = (obj) => s.arcDistance(p, obj) - obj.r;
    const nearest = obstacles.reduce((a, b) => (clearance(a) < clearance(b) ? a : b));
    s.aimAt(nearest);
    const frames = Math.ceil(60 * (clearance(nearest) / 4.9 + 0.35));
    for (let k = 0; k < frames; k++) {
      s.walkSurface(1 / 60);
      assert.ok(clearance(nearest) > 0.31, "Walked through solid scenery");
    }
    assert.ok(clearance(nearest) < 0.5, "Never reached the obstacle");
  });

  test(name + " can be circumnavigated on foot with scenery and collisions enabled", () => {
    const s = session(),
      p = s.land(i);
    // This trail clears the structures on each world. Sliding past boulders
    // shifts the path slightly, so allow a small offset by the end of a lap.
    p.yaw = 1.7;
    s.keys.add("KeyW");
    s.keys.add("ShiftLeft");
    let farthest = 0;
    const frames = Math.ceil(((2 * Math.PI * p.R) / 9.5) * 25);
    for (let k = 0; k < frames; k++) {
      s.walkSurface(1 / 25);
      farthest = Math.max(farthest, s.arcDistance(p, s.landingSite));
    }
    assert.ok(farthest > Math.PI * p.R - 10);
    assert.ok(s.arcDistance(p, s.landingSite) < 25);
    assert.equal(p.lift, 0);
  });

  test(name + " crosses both poles, circles on an oblique heading, and lands anywhere", () => {
    const s = session(),
      p = s.land(i);
    const tick = 1 / 25;
    s.keys.add("KeyW");
    s.keys.add("ShiftLeft");
    s.toggleGlide();
    for (const yaw of [0, 1.173]) {
      p.yaw = yaw;
      p.dx = p.dz = 0;
      let distance = 0,
        farthest = 0;
      while (distance < 2 * Math.PI * p.R) {
        s.walkSurface(tick);
        distance += Math.hypot(p.dx, p.dz) * tick;
        farthest = Math.max(farthest, s.arcDistance(p, s.landingSite));
        close(Math.hypot(...p.n), 1);
        close(s.dot(p.n, p.north), 0);
        const proj = s.chartNormal(...s.chartPoint(p.n));
        close(s.dot(proj, p.n), 1);
        const view = s.surfaceView(p);
        assert.ok(view.vp.every(Number.isFinite));
        close(s.dot(view.fwd, view.up), 0);
        assert.ok(Math.hypot(...view.eye) > p.R + p.terrain.height(p.n));
      }
      assert.ok(farthest > Math.PI * p.R - 2);
      assert.ok(s.arcDistance(p, s.landingSite) < 6.1);
    }
    // Follow the same heading as the map, touch down and record each discovery.
    for (const [j, site] of p.scenery.sites.entries()) {
      s.aimAt(site);
      for (let k = 0; k < 1400 && s.arcDistance(p, site) > 3.1; k++) s.walkSurface(tick);
      assert.ok(s.arcDistance(p, site) <= 3.1, site.name + " unreachable");
      assert.ok(!s.discovered.has(s.siteId(i, j)), "Fly-by awarded a discovery");
      s.keys.clear();
      s.toggleGlide();
      for (let k = 0; k < 50; k++) s.walkSurface(tick);
      assert.equal(p.lift, 0);
      assert.ok(s.discovered.has(s.siteId(i, j)));
      s.keys.add("KeyW");
      s.keys.add("ShiftLeft");
      s.toggleGlide();
    }
    s.aimAt(s.landingSite);
    for (let k = 0; k < 1400 && s.arcDistance(p, s.landingSite) > 3.1; k++) s.walkSurface(tick);
    assert.ok(s.arcDistance(p, s.landingSite) <= 3.1);
  });
}
