const inst = makeInstrument(),
  play = $("[data-act=play]"),
  tempo = $("#tempo"),
  status = $("[data-status]");
let playing = false,
  beat = 0,
  bpm = 95,
  startTime = 0,
  anchor = 0,
  events = [],
  timer = 0,
  raf = 0;
const current = () => (playing ? anchor + (max(0, inst.now() - startTime) * bpm) / 60 : beat);
const gestureError = () => {
  const el = $("[data-error]");
  el.textContent = "Audio is unavailable in this browser.";
  el.hidden = false;
};
function wake() {
  if (!raf && typeof ticker === "function") raf = requestAnimationFrame(ticker);
}
function schedule() {
  const cur = current(),
    upTo = cur + (0.096 * bpm) / 60;
  for (const p of bodies) {
    if (drag?.moved && drag.p === p) continue;
    const target = p.hit + p.period * ceilNear((cur - p.hit) / p.period);
    if (target > upTo || target <= p.last + 0.001) continue;
    const time = max(inst.now(), startTime + ((target - anchor) * 60) / bpm);
    p.last = target;
    inst.hit(p.i, time, mod(target, 4) < 0.01 ? 1.14 : 0.95);
    events.push({ p, time });
  }
  events.sort((a, b) => a.time - b.time);
}
function ceilNear(x) {
  return Math.ceil(x - 1e-6);
}
function start() {
  if (!inst.start()) {
    gestureError();
    return;
  }
  anchor = beat;
  startTime = inst.now() + 0.031;
  playing = true;
  play.setAttribute("aria-label", "Pause music");
  play.querySelector("[data-verb]").textContent = "Pause";
  play.querySelector("[data-icon=play]").hidden = true;
  play.querySelector("[data-icon=pause]").hidden = false;
  schedule();
  timer = setInterval(schedule, 24);
  wake();
}
function stop() {
  beat = current();
  playing = false;
  clearInterval(timer);
  inst.stop();
  events = [];
  for (const p of bodies) if (p.last > beat) p.last = -100;
  play.setAttribute("aria-label", "Play music");
  play.querySelector("[data-verb]").textContent = "Play";
  play.querySelector("[data-icon=play]").hidden = false;
  play.querySelector("[data-icon=pause]").hidden = true;
  wake();
}
function save() {
  const selection = { bpm, offsets: bodies.map((p) => p.hit) };
  try {
    localStorage.setItem("astra63.music", JSON.stringify(selection));
  } catch {}
}
function rate(value) {
  if (playing) {
    anchor = current();
    startTime = inst.now();
  }
  bpm = value;
  tempo.value = String(value);
  $("[data-tempo]").textContent = value;
  tempo.setAttribute("aria-valuetext", value + " beats per minute");
}
function restore(state) {
  const s = state;
  if (
    !s ||
    !Number.isInteger(s.bpm) ||
    s.bpm < 50 ||
    s.bpm > 160 ||
    !Array.isArray(s.offsets) ||
    s.offsets.length !== 6
  )
    return;
  if (!s.offsets.every((v, i) => Number.isFinite(v) && v >= 0 && v < loops[i])) return;
  if (bpm !== s.bpm) rate(s.bpm);
  bodies.forEach((p, i) => {
    if (p.hit !== s.offsets[i]) {
      p.hit = s.offsets[i];
      p.last = -100;
    }
  });
  wake();
}
try {
  restore(JSON.parse(localStorage.getItem("astra63.music")));
} catch {}
play.addEventListener("click", () => (playing ? stop() : start()));
tempo.addEventListener("input", () => rate(tempo.valueAsNumber));
tempo.addEventListener("change", save);
$("[data-act=remix]").addEventListener("click", () => {
  const live = playing;
  if (live) stop();
  beat = 0;
  const newOffsets = [];
  for (const p of bodies.slice().reverse()) {
    let offset = 0;
    if (p.i !== 5)
      for (let j = 0; j < 30; j++) {
        offset = floor(Math.random() * p.period * 2) / 2;
        if (!newOffsets.includes(offset) && offset !== p.hit) break;
      }
    newOffsets.push(offset);
    p.hit = offset;
    p.last = -100;
  }
  if (live) start();
  else wake();
  status.textContent = "New orbit pattern";
  save();
});
