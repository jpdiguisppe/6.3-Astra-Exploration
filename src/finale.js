// A compact recital of the six saved performances. A missed gate becomes
// a rest and a perfect passage voices a second, higher harmonic.
function recital() {
  const notes = [],
    songs = [];
  for (const [i, record] of bestFlights.entries()) {
    const gates = newFlight(i).gates;
    const sequence = [];
    for (const [k, grade] of record.history.entries()) {
      const index = i * 24 + k,
        note = gates[k].note,
        at = index * 0.23;
      if (k % 8 === 0) {
        const rootNote = [40, 43, 38, 45, 43, 40][(i + k / 8) % 6];
        notes.push([at, rootNote, 0.65], [at + 0.045, rootNote + 7, 0.46], [at + 0.5, rootNote + 12, 0.34]);
      }
      if (grade > 0) notes.push([at, note, grade === 2 ? 0.82 : 0.57]);
      if (grade === 2) notes.push([at + 0.07, note + 12, 0.21]);
      sequence.push({ note, grade });
    }
    songs.push(sequence);
  }
  [40, 47, 55, 59, 64, 76].forEach((note, k) => notes.push([144 * 0.23 + k * 0.116, note, 0.74]));
  return { notes: notes.sort((a, b) => a[0] - b[0]), songs };
}
function startFinale() {
  if (nextUnplayed() >= 0) return;
  clearScene();
  isTitle = false;
  root.removeAttribute("data-intro");
  root.setAttribute("data-finale", "");
  const audio = sfxOn && inst.start();
  const useClock = audio ? () => inst.now() : () => performance.now() * 0.001;
  const origin = useClock() + 0.35;
  const { notes, songs } = recital();
  const f = (finale = { clock: () => useClock() - origin, songs });
  let queued = 0;
  if (audio) {
    const schedule = () => {
      while (queued < notes.length && notes[queued][0] < f.clock() + 0.24) {
        const [at, note, level] = notes[queued++];
        if (at > f.clock() - 0.075) inst.tone(note, origin + at, level);
      }
    };
    schedule();
    f.timer = setInterval(schedule, 35);
  }
  $("#endRecital").textContent = "Skip";
  canvas.focus({ preventScroll: true });
  wake();
}
function endFinale() {
  if (!finale) return;
  clearInterval(finale.timer);
  finale = null;
  delete root.dataset.finale;
  inst.stop();
  showTitle();
}
$("#endRecital").onclick = endFinale;
function renderRecital(t) {
  const time = max(0, finale.clock());
  const pos = time / 0.23,
    j = floor(pos / 24),
    segment = mod(pos, 24),
    u = segment / 24;
  const done = j >= 6;
  useAir();
  const c = air;
  if (!done) {
    const m = movements[j],
      body = bodies[m.world];
    const z = reduced.matches ? 0.52 : u;
    yaw = -1.9 + 0.99 * z;
    pitch = 0.34 - z * 0.22;
    setAxes();
    const d = body.r * (3.92 - 1.32 * z + max(0, H / W - 0.8) * 1.85);
    body.pos = [0, 0, -body.d];
    body.energy = 0.62 * pow(1 - mod(pos), 3) * finale.songs[j][floor(segment)].grade;
    cam.eye = plus(
      body.pos,
      plus(
        gain(cam.fwd, -d),
        plus(gain(cam.right, ((-d * W) / cam.zoom) * (0.29 - z * 0.17)), gain(cam.up, -d * 0.13)),
      ),
    );
    renderer.render(t, body);
    setText($("#reelSmall"), "Movement " + twoDigits(j + 1) + " / " + labels[m.world]);
    setText($("#reelTitle"), m.name);
    const width = min(W * 0.78, H * 0.62);
    const x0 = W * 0.1,
      y0 = H * 0.79;
    for (let k = 0; k < 24; k++) {
      const note = finale.songs[j][k];
      const x = x0 + (k * width) / 24,
        y = y0 - (note.note - 52) * 1.8;
      const struck = note.grade && segment >= k;
      const col = note.grade === 2 ? [255, 214, 142] : [137, 255, 238];
      if (struck && segment - k < 1) glow(c, x, y, 28, col, 1 - (segment - k));
      c.fillStyle = struck ? color(col) : "#ffffff54";
      c.fillRect(x, y, 2, y0 - y + 3);
      circle(c, x + 1, y, note.grade ? 3 : 1, struck ? color(col) : "#ffffff66");
    }
    if (!reduced.matches) {
      c.fillStyle = color([0, 5, 18], clamp(1 - min(u, 1 - u) * 11));
      c.fillRect(0, 0, W, H);
    }
  } else {
    if (!finale.complete) {
      finale.complete = true;
      snap();
      setText(
        $("#reelSmall"),
        "Six movements · " + bestFlights.reduce((s, v) => s + v.score, 0).toLocaleString() + " points",
      );
      setText($("#reelTitle"), "Flight series complete");
      $("#endRecital").textContent = "Main menu";
    }
    bodies.forEach((p) => (p.energy = clamp(1 - (time - 33.12) * 0.41)));
    renderer.render(t);
  }
  if (!done || time < 37) wake();
  else clearInterval(finale.timer);
}
