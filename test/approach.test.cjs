const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const scripts = [
  "common",
  "planet-frame",
  "navigation",
  "horizon",
  "terrain",
  "scenery",
  "globe",
  "explore",
  "approach",
  "atlas",
]
  .map((file) => readFileSync(join(__dirname, "..", "src", file + ".js"), "utf8"))
  .join("\n");

// Drive the game's real key handlers, orbital camera, atmosphere and terrain.
// The DOM stand-in only supplies the controls and output nodes.
const start = new Function(`
  "use strict";
  const listeners={};
  const window={addEventListener(name,fn){listeners[name]=fn}};
  const element={style:{},classList:{add(){}},addEventListener(){},setAttribute(){},focus(){},
    selectedOptions:[{textContent:"Planet"}]};
  const document={getElementById:()=>({dataset:{},querySelector:()=>element})};
  const sheet={open:false}, matchMedia=()=>({matches:false}), status={};
  const gl=null, playing=false, tempo={}, localStorage={getItem(){return null}, setItem(){}};
  let beat=0;
  function disposeApproach() {}
  function updateInstruments() {}
  function updateRecords() {}
  function notify() {}
  function wake() {}
  function dismissMenus() {}
  ${scripts}
  W=1280; H=720; cam.zoom=0.988*H;
  renderer={};
  snap();
  updateBodies();
  return {
    cam, bodies, sunBody, intercept, landingSite, arcDistance, aimAt, dot, labels,
    zoomBy, turnGround, course, approachView, planetFrame, planetTime, advancePassage,
    get g(){return ground},
    get state(){return root.dataset.state},
    get mode(){return mode},
    get transfer(){return passage},
    press(code){listeners.keydown({code,preventDefault(){}})},
    release(code){listeners.keyup({code})},
    orbit(i,azimuth,elevation){
      visit(i,true);
      pilot(performance.now()/1000,0.02);
      if(azimuth!==undefined)yaw=azimuth;
      if(elevation!==undefined)pitch=elevation;
      pilot(performance.now()/1000,0.02);
    },
    step(dt=1/40,music=false){
      if(music)beat+=dt*1.5;
      sceneTime+=dt;
      updateBodies();
      if(!ground)pilot(performance.now()/1000,dt);
      if(ground?.flight)flyApproach(ground,dt);
      else if(ground)walkSurface(dt);
    }
  };
`);
function until(s, ready, dt = 1 / 40, music = false) {
  for (let k = 0; k < Math.ceil(9 / dt) && !ready(); k++) s.step(dt, music);
  assert.ok(ready(), "Unexpected flight state " + s.state);
}
const near = (actual, expected, tol = 1e-7) =>
  assert.ok(Math.abs(actual - expected) < tol, actual + " differs from " + expected);
const vectorNear = (a, b) => a.forEach((v, j) => near(v, b[j]));
const game = start();
test("a boosted sweep selects the first world and leaves grazing or receding passes alone", () => {
  const p = { pos: [3, 0, 0], r: 0.51 },
    q = { pos: [-1, 0, 0], r: 0.7 };
  const hit = game.intercept([10, 0, 0], [-20, 0, 0], [q, p]);
  assert.equal(hit.p, p);
  near(Math.hypot(...hit.offset), p.r * 1.58);
  assert.equal(game.intercept([5, 0.55, 0], [0, 0.55, 0], [p]), null);
  assert.equal(game.intercept([3.75, 0, 0], [5, 0, 0], [p]), null);
});
for (const [i, label] of game.labels.entries()) {
  test(label + " flies from moving orbit to terrain on W alone and records the actual touchdown", () => {
    const s = start();
    s.orbit(i);
    const startNormal = s.cam.fwd.map((x) => -x);
    const aimAtThrust = s.planetFrame(i, s.planetTime(i)).toLocal(startNormal);
    s.press("KeyW");
    const dt = i % 2 ? 0.05 : 1 / 60;
    until(s, () => s.state === "approach", dt, true);
    assert.equal(s.transfer, null);
    const g = s.g,
      f = g.flight;
    const aimed = f.frame.toLocal(startNormal);
    vectorNear(aimed, aimAtThrust);
    vectorNear(aimed, g.n);
    const { view } = s.approachView(g);
    vectorNear(f.frame.toSpace(view.fwd), s.cam.fwd);
    vectorNear(f.frame.toSpace(view.right), s.cam.right);
    const p = s.bodies[i];
    near(Math.hypot(...s.cam.eye.map((v, j) => v - p.pos[j])) / p.r, Math.hypot(...view.eye) / g.R);
    until(s, () => s.state === "surface", dt, true);
    s.release("KeyW");
    assert.equal(s.g.i, i);
    assert.equal(g.flight, null);
    assert.equal(g.altitude, 0);
    assert.equal(s.transfer, null);
    assert.ok(s.arcDistance(g, { n: aimed }) < 5, "missed the aimed location");
    near(s.arcDistance(g, g.home), 0);
    near(s.dot(g.north, g.n), 0);
    const home = g.home.n.slice();
    s.press("KeyD");
    for (let j = 0; j < 40; j++) s.step();
    s.release("KeyD");
    vectorNear(home, g.home.n);
    assert.ok(s.arcDistance(g, g.home) > 0.1);
    s.aimAt(g.home);
    near(g.yaw, s.course(g, g.home));
  });
}
test("approach can pause, steer sideways and land far from the default pad", () => {
  const s = start();
  s.orbit(3, 2.1, -1.25);
  s.press("KeyW");
  until(s, () => s.state === "approach");
  for (let k = 0; k < 14; k++) s.step();
  s.release("KeyW");
  const g = s.g,
    initial = { n: g.n.slice() },
    height = g.altitude;
  for (let k = 0; k < 20; k++) s.step();
  near(g.altitude, height);
  s.press("KeyA");
  for (let k = 0; k < 9; k++) s.step();
  s.release("KeyA");
  s.turnGround(-90, 26);
  s.press("KeyW");
  until(s, () => s.state === "surface");
  assert.ok(s.arcDistance(g, initial) > 30);
  assert.ok(s.arcDistance(g, s.landingSite) > 100);
});
test("reversing returns to space, then a boosted approach can land", () => {
  const s = start();
  s.orbit(4, 0.7, 1.4);
  s.press("KeyW");
  until(s, () => s.state === "approach");
  for (let k = 0; k < 20; k++) s.step();
  s.release("KeyW");
  s.press("KeyS");
  until(s, () => s.state === "orbit");
  assert.equal(s.g, null);
  assert.equal(s.mode, "fly");
  s.release("KeyS");
  s.press("ShiftLeft");
  s.press("KeyW");
  until(s, () => s.state === "surface", 0.05);
  assert.equal(s.g.i, 4);
});
test("orbit zoom descends to a new spot, and the sun never starts an approach", () => {
  const s = start();
  s.orbit(-1);
  s.zoomBy(-4);
  for (let k = 0; k < 100; k++) s.step();
  assert.equal(s.g, null);
  s.orbit(5, 1.3, -1.16);
  s.zoomBy(-4);
  until(s, () => s.state === "surface");
  assert.equal(s.g.i, 5);
  assert.ok(s.arcDistance(s.g, s.landingSite) > 100);
});

test("a held climb leaves the underside of a planet without repeatedly re-entering", () => {
  const s = start();
  s.orbit(0, 0.4, -1.38);
  s.press("KeyW");
  until(s, () => s.state === "approach");
  s.release("KeyW");
  s.press("KeyE");
  until(s, () => s.state === "orbit");
  const distance = () => Math.hypot(...s.cam.eye.map((x, j) => x - s.bodies[0].pos[j]));
  const startDistance = distance();
  for (let j = 0; j < 12; j++) s.step();
  assert.equal(s.g, null);
  assert.ok(distance() > startDistance + 0.2);

  // Pressing E again uses the free-flight vertical axis, now toward Jade.
  s.release("KeyE");
  s.press("KeyE");
  until(s, () => s.state === "surface");
  assert.equal(s.g.i, 0);
});

test("takeoff leaves from the current surface position at the current spin", () => {
  const s = start();
  s.orbit(0, 0.4, -1.38);
  s.press("KeyW");
  until(s, () => s.state === "surface");
  s.release("KeyW");
  s.press("KeyG");
  s.press("KeyW");
  for (let k = 0; k < 180; k++) s.step();
  s.release("KeyW");
  const g = s.g;
  assert.ok(s.arcDistance(g, g.home) > 100);
  s.press("KeyL");
  s.advancePassage(s.transfer.start + 1.2);
  assert.equal(s.g, null);
  const body = s.bodies[g.i];
  const relative = s.cam.eye.map((x, j) => x - body.pos[j]);
  const radial = relative.map((x) => x / Math.hypot(...relative));
  vectorNear(s.planetFrame(g.i, s.planetTime(g.i)).toLocal(radial), g.n);
});

for (const [i, label] of game.labels.entries()) {
  test(label + " climbs directly from gliding into free flight with the same heading", () => {
    const s = start();
    s.orbit(i, 1.3, -0.8);
    s.press("KeyW");
    until(s, () => s.state === "surface");
    s.release("KeyW");
    s.press("KeyG");
    s.press("KeyD");
    for (let k = 0; k < 40; k++) s.step();
    s.release("KeyD");
    s.press("KeyE");
    until(s, () => s.state === "approach");
    const f = s.g.flight,
      radial = s.g.n;
    assert.ok(s.g.altitude > 65);
    const forward = f.frame.toSpace(f.fwd),
      right = f.frame.toSpace(f.right);
    until(s, () => s.state === "orbit");
    assert.equal(s.mode, "fly");
    vectorNear(s.cam.fwd, forward);
    vectorNear(s.cam.right, right);
    const from = s.cam.eye;
    for (let j = 0; j < 10; j++) s.step();
    assert.equal(s.g, null);
    assert.ok(
      s.dot(
        f.frame.toSpace(radial),
        s.cam.eye.map((x, j) => x - from[j]),
      ) > 0.05,
    );
    vectorNear(s.cam.fwd, forward);
  });
}
