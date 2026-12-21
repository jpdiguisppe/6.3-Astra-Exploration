const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const scripts = ["common", "routes", "globe", "terrain"]
  .map((name) => readFileSync(join(__dirname, "../src", name + ".js"), "utf8"))
  .join("\n");
const {
  movements,
  newFlight,
  gateCenter,
  flightMedal,
  flyCourse,
  checkGate,
  flightLimit,
  passMark,
  surveyTrack,
  trackFrame,
  createTerrain,
  worldRadii,
} = new Function(`
  "use strict";
  const document = {getElementById: () => ({ querySelector() {} })};
  ${scripts}
  return {movements, newFlight, gateCenter, flightMedal, flyCourse, checkGate,
    flightLimit, passMark, surveyTrack, trackFrame, createTerrain, worldRadii};
`)();

function fly(index, fps, steering, boost = false) {
  const r = newFlight(index);
  r.phase = "flying";
  const events = [];
  // Only use the current gate's displayed position. No teleporting the ship
  // or predicting where a drifting gate will end up at the crossing.
  for (let frame = 0; frame < fps * 100 && r.phase === "flying"; frame++) {
    const gate = r.gates[r.history.length];
    const input = { boost };
    if (gate && steering) {
      const target = gateCenter(gate, r.distance);
      if (steering === "keys") {
        input.x = Math.sign(target.x - r.x);
        input.y = Math.sign(target.y - r.y);
      } else input.target = target;
    }
    flyCourse(r, input, 1 / fps, (e) => events.push(e));
  }
  assert.equal(r.phase, "finished");
  assert.deepEqual(
    events.map((e) => e.gate.k),
    Array.from({ length: 24 }, (_, i) => i),
  );
  assert.deepEqual(
    events.map((e) => e.grade),
    r.history,
  );
  assert.equal(
    events.reduce((sum, e) => sum + e.points, 0),
    r.points,
  );
  const end = structuredClone(r);
  flyCourse(r, { boost: true, x: 1 }, 0.1, assert.fail);
  assert.deepEqual(r, end);
  return r;
}

test("the flight series visits each planet once and requires active steering for bronze", () => {
  assert.deepEqual(movements.map((m) => m.world).sort(), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([passMark - 1, passMark, 19, 20, 23, 24].map(flightMedal), [0, 1, 1, 2, 2, 3]);
  for (const [index, route] of movements.entries()) {
    const idle = fly(index, 60, null);
    assert.ok(idle.hits < passMark, route.name + " awarded a medal without steering");
    assert.equal(idle.x, 0);
    assert.equal(idle.y, 0);
  }
});

for (const [index, route] of movements.entries()) {
  test(route.name + " is playable with keys and pointer targets at 20, 60 and 144 Hz", () => {
    const normal = fly(index, 60, "keys");
    assert.equal(normal.hits, 24);
    assert.equal(normal.longest, 24);
    assert.equal(normal.perfect, 24);
    assert.equal(flightMedal(normal.hits), 3);
    assert.ok(normal.gates.every((gate) => Number.isInteger(gate.note)));
    for (const fps of [20, 60, 144]) {
      for (const steering of ["keys", "pointer"]) {
        const replay = fly(index, fps, steering);
        assert.deepEqual(replay.history, normal.history);
        assert.equal(replay.points, normal.points);
        assert.ok(Math.abs(replay.elapsed - normal.elapsed) < 0.01);
      }
    }
    const fast = fly(index, 30, "pointer", true);
    assert.ok(fast.elapsed < normal.elapsed);
    assert.equal(fast.hits, 24);
    assert.ok(fast.points > normal.points);
  });

  test(route.name + " gate rims and the ship's lowest path clear the actual terrain", () => {
    const r = newFlight(index);
    const R = worldRadii[route.world];
    const terrain = createTerrain(route.world, null, R);
    surveyTrack(r, { R, terrain });
    const clearance = (s, x, y) => r.height(s) + y - terrain.height(trackFrame(s, x, R).n);
    for (const gate of r.gates) {
      const { x, y } = gateCenter(gate, gate.at);
      for (let j = 0; j < 32; j++) {
        const a = (2 * Math.PI * j) / 32;
        assert.ok(clearance(gate.at, x + gate.radius * Math.cos(a), y + gate.radius * Math.sin(a)) > 0);
      }
    }
    for (let s = 0; s < r.gates.at(-1).at + 48; s += 2) {
      for (let x = -flightLimit[0]; x <= flightLimit[0]; x += 2) {
        assert.ok(clearance(s, x, -flightLimit[1]) > 0);
      }
    }
  });
}

test("a miss ends the chain and centred hits restore more focus than glancing hits", () => {
  const r = newFlight(0);
  r.focus = 0;
  const hit = (offset) => {
    const g = r.gates[r.history.length];
    const { x, y } = gateCenter(g, g.at);
    return checkGate(r, g, x + g.radius * offset, y);
  };
  assert.equal(hit(0).points, 200);
  const perfectCharge = r.focus;
  assert.equal(hit(0.85).points, 110);
  assert.ok(r.focus > perfectCharge && r.focus < perfectCharge * 2);
  const charge = r.focus;
  assert.equal(hit(1.01).points, 0);
  assert.equal(r.focus, charge);
  assert.equal(r.chain, 0);
  assert.equal(r.longest, 2);
  assert.equal(hit(1).points, 100);
  assert.deepEqual(r.history, [2, 1, 0, 1]);
  assert.equal(r.points, 410);
  assert.equal(r.hits, 3);
  assert.equal(r.perfect, 1);
});

test("focus slows forward travel without slowing steering, overrides boost and runs out", () => {
  const focused = newFlight(0),
    normal = newFlight(0);
  const controls = { x: 1, y: -1, focus: true, boost: true };
  flyCourse(focused, controls, 0.5, assert.fail);
  assert.deepEqual(focused, normal, "ready countdown consumed controls");
  focused.phase = normal.phase = "flying";
  flyCourse(focused, controls, 0.5, assert.fail);
  flyCourse(normal, { x: 1, y: -1 }, 0.5, assert.fail);
  assert.equal(focused.x, normal.x);
  assert.equal(focused.y, normal.y);
  assert.ok(focused.distance < normal.distance);
  assert.ok(focused.focus < 1);
  assert.equal(focused.boost, 0);
  flyCourse(focused, controls, 3.75, assert.fail);
  assert.equal(focused.focus, 0);
  assert.equal(focused.slowing, false);
  assert.ok(focused.speed > normal.speed);
  assert.deepEqual([focused.x, -focused.y], flightLimit);
});

test("a long frame can cross several gates, scoring each exactly once in order", () => {
  const r = newFlight(0);
  r.phase = "flying";
  const crossed = [];
  flyCourse(r, {}, 6, (event) => crossed.push(event.gate.k));
  assert.deepEqual(
    crossed,
    r.gates.filter((gate) => gate.at <= r.distance).map((gate) => gate.k),
  );
  assert.ok(crossed.length > 1);
});
