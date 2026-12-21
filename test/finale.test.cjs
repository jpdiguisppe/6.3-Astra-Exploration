const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const source = ["common", "routes", "finale"]
  .map((file) => readFileSync(join(__dirname, "..", "src", file + ".js"), "utf8"))
  .join("\n");
const play = new Function(
  "bestFlights",
  `
 "use strict";
 const document={getElementById:()=>({querySelector:()=>({})})};
 ${source}
 return recital();
`,
);
const records = () => Array.from({ length: 6 }, () => ({ history: Array(24).fill(1) }));

test("the six movements preserve rests, high harmonics and timing from each recorded flight", () => {
  const saved = records(),
    normal = play(saved);
  saved[0].history[1] = 0;
  saved[5].history[22] = 2;
  const { songs, notes } = play(saved);
  assert.equal(songs.length, 6);
  assert.equal(notes.length, normal.notes.length);
  assert.equal(songs[0][1].grade, 0);
  assert.equal(songs[5][22].grade, 2);
  assert.ok(normal.notes.some(([t]) => t === 0.23));
  assert.ok(!notes.some(([t]) => t === 0.23));
  const time = 142 * 0.23;
  assert.ok(notes.some(([t, p]) => t === time + 0.07 && p === songs[5][22].note + 12));
  assert.deepEqual(
    notes.filter(([t]) => t >= 144 * 0.23).map(([, p]) => p),
    [40, 47, 55, 59, 64, 76],
  );
  for (const [k, [at, pitch, level]] of notes.entries()) {
    assert.ok(at >= 0 && pitch > 0 && level > 0 && level <= 1);
    assert.ok(k === 0 || at >= notes[k - 1][0]);
  }
  assert.deepEqual(play(saved), { songs, notes });
});
