// Each row is a four-note phrase in E minor pentatonic. The discovery log
// preserves insertion order, so players arrange the melody by choosing a route.
const landmarkPitches = [
  [76, 71, 79, 74],
  [71, 74, 69, 67],
  [67, 64, 69, 71],
  [62, 67, 64, 59],
  [69, 74, 76, 71],
  [64, 59, 62, 52],
];

function journeyScore(ids) {
  const melody = Array.from(ids, (id, k) => {
    const i = id % labels.length,
      j = floor(id / labels.length);
    const bar = floor(k / 4),
      beat = bar * 4 + [0, 1, 1.5, 2.75][k % 4];
    return { beat, midi: landmarkPitches[i][j], world: i, name: surfaceSiteNames(i)[j] };
  });
  const events = [];
  for (const [k, note] of melody.entries()) {
    if (k % 4 === 0) {
      const bass = [40, 43, 38, 45, 43, 40][k / 4];
      events.push({ beat: note.beat, midi: bass, gain: 0.55 });
      events.push({ beat: note.beat + 0.07, midi: bass + 7, gain: 0.35 });
    }
    events.push({ ...note, gain: k % 4 === 2 ? 0.72 : 0.96 });
  }
  const complete = melody.length === totalSites;
  if (complete) {
    // Leave a breath before the final open E chord.
    [40, 52, 59, 67, 76].forEach((midi, k) => events.push({ beat: 24 + k * 0.125, midi, gain: 0.65 }));
  }
  events.sort((a, b) => a.beat - b.beat);
  return { melody, events, complete };
}

// The instrument clock drives sound and the highlighted point on the chart.
// Pause the orbit sequencer while the player listens, keeping its beat intact.
let performanceRun = null;
function finishJourney(resume = true) {
  if (!performanceRun) return;
  const run = performanceRun;
  performanceRun = null;
  clearInterval(run.timer);
  inst.stop();
  showNote(-1);
  $("#listen span").textContent = "Play melody";
  icon($("#listen i"), "play");
  if (resume && run.wasPlaying && !document.hidden && !stalled) start();
}
function playJourney() {
  if (performanceRun) {
    finishJourney();
    return;
  }
  if (!discovered.size) return;
  const wasPlaying = playing;
  if (wasPlaying) stop();
  if (!inst.start()) {
    $("#nowPlaying").textContent = "Audio unavailable";
    return;
  }
  const { melody, events } = journeyScore(discovered);
  const beatLength = 60 / bpm,
    origin = inst.now() + 0.045;
  const end = origin + events.at(-1).beat * beatLength + 2.15;
  let queued = 0,
    currentNote = -1;
  function tick() {
    const now = inst.now();
    if (now >= end) {
      finishJourney();
      return;
    }
    while (queued < events.length && origin + events[queued].beat * beatLength <= now + 0.15) {
      const event = events[queued++];
      const when = origin + event.beat * beatLength;
      if (when >= now - 0.08) inst.tone(event.midi, when, event.gain);
    }
    let next = currentNote;
    while (next + 1 < melody.length && origin + melody[next + 1].beat * beatLength <= now) next++;
    if (next !== currentNote) {
      currentNote = next;
      showNote(next, melody[next]);
    }
  }
  $("#listen span").textContent = "Stop";
  icon($("#listen i"), "stop");
  performanceRun = { wasPlaying, timer: setInterval(tick, 25) };
  tick();
}
function showNote(k, note) {
  $("#score").querySelector(".sounding")?.classList.remove("sounding");
  if (note) $("#score").querySelectorAll(".recorded")[k].classList.add("sounding");
  $("#nowPlaying").textContent = note ? note.name : discovered.size + " / " + totalSites + " notes";
}
function drawJourney() {
  const { melody, complete } = journeyScore(discovered);
  $("#logIntro").textContent = complete
    ? "All 24 landmarks found. Listen to your journey in the order you traveled."
    : melody.length
      ? "Each landmark adds a note. The melody follows the route you took."
      : "Follow the diamond on foot. Get within 10 m of a landmark to add the first note to your melody.";
  $("#listen").disabled = !melody.length;
  const svg = $("#score");
  svg.replaceChildren();
  const add = (name, attrs) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    svg.append(el);
    return el;
  };
  const x = (k) => 12 + k * 18;
  const y = (note) => 68 - (note.midi - 52) * 2;
  for (let row = 0; row < 5; row++)
    add("path", { d: "M12 " + (16 + row * 13) + " h414", stroke: "#a9c9ee19" });
  if (melody.length > 1)
    add("polyline", {
      points: melody.map((note, k) => [x(k), y(note)].join(",")).join(" "),
      fill: "none",
      stroke: "#a3dfd583",
      "stroke-width": 1.5,
    });
  for (let k = 0; k < totalSites; k++) {
    const note = melody[k];
    if (!note) {
      add("circle", { cx: x(k), cy: 42, r: 2, fill: "#8298b777" });
      continue;
    }
    const el = add("circle", {
      cx: x(k),
      cy: y(note),
      r: 4,
      fill: color(palette[note.world]),
      class: "recorded",
    });
    const title = document.createElementNS(svg.namespaceURI, "title");
    title.textContent = labels[note.world] + " · " + note.name;
    el.append(title);
  }
  showNote(-1);
}
