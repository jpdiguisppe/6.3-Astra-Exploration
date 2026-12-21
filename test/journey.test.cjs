const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const scripts = ["common", "scenery", "globe", "explore", "journey"]
  .map((name) => readFileSync(join(__dirname, "..", "src", name + ".js"), "utf8"))
  .join("\n");

// Use a controllable audio clock, no speaker or storage access required.
const run = new Function(
  "ids",
  `
  "use strict";
  let saved=JSON.stringify(ids), now=0, interval=null, playing=false, endings=0;
  const localStorage={getItem(){return saved},setItem(_,value){saved=value}};
  const element={addEventListener(){},classList:{add(){},remove(){}},querySelector(){return null},
    querySelectorAll(){return Array(24).fill(element)}};
  const document={getElementById:()=>({querySelector:()=>element})};
  function updateRecords(){}
  function notify(){}
  function openSheet(log){if(log)endings++}
  function icon(){}
  function setInterval(fn){interval=fn; return 1}
  function clearInterval(){interval=null}
  const bpm=120,stalled=false,heard=[];
  const inst={start(){return true},now:()=>now,tone:(midi,when)=>heard.push({midi,when}),stop(){}};
  function stop(){playing=false}
  function start(){playing=true}
  ${scripts}
  const sites=surfaceSiteNames(0).map((name,k)=>({name,n:[sin(k*.43),cos(k*.43),0]}));
  ground={i:0,n:[0,1,0],R:260,scenery:{sites},gliding:false,lift:0,vy:0,dy:0};
  ground.goal=nextLandmark(ground);
  return {ground,sites,collect,discovered,journeyScore,playJourney,finishJourney,heard,start,
    load:()=>JSON.parse(saved),endings:()=>endings,
    get playing(){return playing},get active(){return !!interval},
    tick(){now+=.025;interval?.()}
  };
`,
);
const all = Array.from({ length: 24 }, (_, i) => i);

test("a new landmark advances the compass and keeps custom map pins", () => {
  const s = run([]);
  assert.equal(s.ground.goal, s.sites[0]);
  s.collect(0, 0);
  assert.equal(s.ground.goal, s.sites[1]);
  const pin = { name: "My pin", n: [0, 0, -1] };
  s.ground.goal = pin;
  s.collect(0, 1);
  assert.equal(s.ground.goal, pin);
  assert.equal(s.endings(), 0);
  assert.deepEqual(s.load(), [0, 6]);
});
test("the last discovery completes the piece once and leaves no stale target", () => {
  const s = run(all.slice(1));
  assert.ok(!s.journeyScore(s.discovered).complete);
  s.collect(0, 0);
  assert.equal(s.endings(), 1);
  assert.equal(s.ground.goal, null);
  const reload = run(s.load());
  assert.equal(reload.endings(), 0);
  assert.equal(reload.ground.goal, null);
  assert.equal(reload.journeyScore(reload.discovered).complete, true);
  assert.deepEqual([...reload.discovered], [...all.slice(1), 0]);
});
test("a route has one colored lead note per unique landmark, in order, plus a closing chord at 24", () => {
  const s = run([10, 14, 0, 10]);
  const partial = s.journeyScore(s.discovered);
  assert.deepEqual(
    partial.melody.map((n) => n.name),
    ["Solar Needle", "Ember Engine", "Verdant Crown"],
  );
  assert.equal(partial.events.filter((e) => e.beat >= 24).length, 0);
  const { melody, events } = s.journeyScore(all);
  assert.equal(new Set(melody.map((n) => n.name)).size, 24);
  assert.equal(events.filter((e) => e.beat >= 24).length, 5);
  assert.ok(
    events.every((e, k) => e.gain > 0 && Number.isFinite(e.midi) && (!k || e.beat >= events[k - 1].beat)),
  );
  assert.deepEqual(
    s.journeyScore(all.slice().reverse()).melody.map((n) => n.midi),
    melody.map((n) => n.midi).reverse(),
  );
});
test("playback uses the audio clock, stops at the end and restores the former orbit music state", () => {
  const s = run(all);
  s.start();
  s.playJourney();
  assert.equal(s.playing, false);
  for (let k = 0; k < 700; k++) s.tick();
  assert.equal(s.active, false);
  assert.equal(s.playing, true);
  assert.deepEqual(
    s.heard,
    s.journeyScore(all).events.map((e) => ({ midi: e.midi, when: 0.045 + e.beat * 0.5 })),
  );
  const quiet = run([5]);
  quiet.playJourney();
  quiet.tick();
  quiet.finishJourney();
  assert.equal(quiet.playing, false);
  assert.equal(quiet.active, false);
  const empty = run([]);
  empty.playJourney();
  assert.equal(empty.active, false);
});
