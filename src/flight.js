// The same six planets support free flight and the scored flight series.
let isTitle = true,
  run = null,
  courseIndex = 0,
  sfxOn = true,
  scanTime = -20;
const bestFlights = Array(6).fill(null);
try {
  const saved = JSON.parse(localStorage.getItem("astra63.flights"));
  if (Array.isArray(saved))
    saved.slice(0, 6).forEach((v, i) => {
      if (
        v &&
        Number.isFinite(v.score) &&
        v.score >= 0 &&
        Array.isArray(v.history) &&
        v.history.length === 24 &&
        v.history.every((x) => [0, 1, 2].includes(x))
      )
        bestFlights[i] = v;
    });
  sfxOn = localStorage.getItem("astra63.fx") !== "off";
} catch {}
const earned = (v) => (v ? flightMedal(v.history.filter(Boolean).length) : 0);
const medalName = ["", "Bronze", "Silver", "Gold"];
const nextUnplayed = () => bestFlights.findIndex((v) => !earned(v));
const twoDigits = (v) => String(v).padStart(2, "0");
const setText = (el, s) => {
  if (el.textContent !== String(s)) el.textContent = s;
};
for (const [j, m] of movements.entries()) {
  const el = document.createElement("button");
  el.title = labels[m.world] + " · " + m.name;
  el.setAttribute("aria-label", el.title);
  el.onclick = () => pickCourse(j, true);
  $("#pips").append(el);
}
function pickCourse(index, chime = false) {
  courseIndex = mod(index, movements.length);
  const m = movements[courseIndex],
    v = bestFlights[courseIndex];
  $("#routeName").textContent = labels[m.world];
  $("#trackIndex").textContent = twoDigits(courseIndex + 1) + " / " + m.name;
  $("#launch span").textContent = v ? "Fly again" : "Begin flight";
  $("#editionText").textContent = earned(v)
    ? medalName[earned(v)] + " · " + v.score.toLocaleString() + " pts"
    : "Flight series";
  Array.from($("#pips").children).forEach((el, j) => {
    el.setAttribute("aria-pressed", j === courseIndex);
    el.toggleAttribute("data-earned", !!earned(bestFlights[j]));
  });
  if (chime && sfxOn) inst.audition(m.world);
  wake();
}
function syncSound() {
  $("#sound").setAttribute("aria-pressed", String(sfxOn));
  const s = sfxOn ? "Mute effects" : "Enable effects";
  $("#sound").title = s;
  $("#sound").setAttribute("aria-label", s);
  icon($("#sound i"), sfxOn ? "sound" : "silent");
}
$("#sound").onclick = () => {
  sfxOn = !sfxOn;
  syncSound();
  if (!sfxOn) silenceDrive();
  if (run) canvas.focus({ preventScroll: true });
  audioFlight("mute", !sfxOn);
  if (sfxOn && run?.phase === "flying") audioFlight("start", run);
  else if (sfxOn) inst.audition(3);
  try {
    localStorage.setItem("astra63.fx", sfxOn ? "on" : "off");
  } catch {}
};
$("#next").onclick = () => pickCourse(courseIndex + 1, true);
$("#prev").onclick = () => pickCourse(courseIndex - 1, true);
$("#logTitle").onclick = () => openSheet(true);
$("#roam").onclick = () => freeSpace();
$("#launch").onclick = () => enterCourse(courseIndex);
$("#menu").onclick = () => showTitle();
function titleFrame(t, dt) {
  const narrow = W <= H,
    p = bodies[movements[courseIndex].world];
  p.pos = [0, 0, -p.d];
  const a = reduced.matches ? 0 : sin(sceneTime * 0.13);
  yaw = -1.74 + a * 0.037;
  pitch = 0.26 + 0.012 * a;
  setAxes();
  const depth = p.r * (narrow ? max(7.4, (4.02 * H) / W) : max(4.22, (4.85 * H) / W));
  cam.eye = plus(
    p.pos,
    plus(
      gain(cam.fwd, -depth),
      plus(
        gain(cam.right, (-depth * (narrow ? 0.082 : 0.233) * W) / cam.zoom),
        gain(cam.up, (-depth * (narrow ? 0.15 : 0.14) * H) / cam.zoom),
      ),
    ),
  );
  renderer.render(t, p);
  paintShip({
    dt,
    time: reduced.matches ? 0 : sceneTime,
    hero: true,
    x: narrow ? 0.46 : 0.646,
    y: narrow ? 0.423 : 0.671,
    width: narrow ? min(0.62 * W, 0.296 * H) : min(0.397 * W, 0.656 * H),
    yaw: 0.78,
    tilt: -0.58,
    roll: -0.1,
    visible: true,
  });
}
function clearScene() {
  if (sheet.open) sheet.close();
  silenceDrive();
  audioFlight("stop");
  scanTime = -20;
  if (playing) stop();
  finishJourney(false);
  if (document.pointerLockElement) document.exitPointerLock();
  if (ground) leaveGround();
  passage = run = null;
  delete root.dataset.race;
  $("#notice").hidden = tooltip.hidden = true;
  $("#veil").style.opacity = 0;
  drag = null;
  hover = -2;
  pointerMap.clear();
  releaseKeys();
  dismissMenus();
  clearAir();
  paintShip({ visible: false });
  snap();
  updateBodies();
  restoreOrbitUI();
  wake();
}
function showTitle() {
  clearScene();
  isTitle = true;
  root.setAttribute("data-intro", "");
  pickCourse(courseIndex);
  canvas.focus({ preventScroll: true });
}
function freeSpace(destination) {
  clearScene();
  isTitle = false;
  root.removeAttribute("data-intro");
  canvas.focus({ preventScroll: true });
  if (destination !== undefined) visit(destination);
  if (sfxOn) inst.audition(4);
}
function renderRecords() {
  const host = $("#recordsExtra");
  host.innerHTML = '<h3>Flight series</h3><div class="bests"></div>';
  for (const [j, m] of movements.entries()) {
    const el = document.createElement("button"),
      v = bestFlights[j],
      amount = document.createElement("b");
    amount.textContent = v ? (medalName[earned(v)] || "Try again") + " · " + v.score.toLocaleString() : "—";
    el.append(labels[m.world], amount);
    el.title = "Fly " + m.name;
    el.onclick = () => enterCourse(j);
    host.querySelector(".bests").append(el);
  }
  if (nextUnplayed() < 0) {
    const recital = document.createElement("button");
    recital.className = "call";
    recital.textContent = "Play finale";
    recital.onclick = startFinale;
    host.append(recital);
  } else {
    const hint = document.createElement("p");
    hint.textContent = "Earn a medal on every world to hear your finale.";
    host.append(hint);
  }
  const h = document.createElement("h3");
  h.textContent = "Landmarks";
  host.append(h);
}
syncSound();
pickCourse(max(0, nextUnplayed()));

function audioFlight(action, ...args) {
  if (sfxOn || ["mute", "stop"].includes(action)) flightAudio[action](...args);
}
function resetPilot() {
  releaseKeys();
  if (run) {
    run.pointer = null;
    run.target = null;
    run.boostKey = false;
    run.focusKey = false;
  }
  $("#boostHold").classList.remove("active");
  $("#focusHold").classList.remove("active");
}
function enterCourse(index) {
  clearScene();
  isTitle = false;
  root.removeAttribute("data-intro");
  const r = (run = newFlight(index));
  courseIndex = index;
  selectedWorld = r.route.world;
  enterGround(r.route.world);
  surveyTrack(r, ground);
  root.dataset.race = r.phase;
  $("#hitCue").hidden = true;

  $("#stageName").textContent = twoDigits(index + 1) + " / " + r.route.name;
  $("#stageWorld").textContent = labels[r.route.world];
  $("#strips").innerHTML = "<b></b>".repeat(r.gates.length);
  $("#guideText").textContent =
    (matchMedia("(pointer:coarse)").matches ? "Drag" : "Use WASD, arrows or drag") +
    " to steer. Line up the small circle with each diamond. Hit 14 gates for a medal.";
  if (sfxOn) inst.audition(r.route.world);
  resetPilot();
  canvas.focus({ preventScroll: true });
  wake();
}
function launchRun() {
  if (!run || !["ready", "paused"].includes(run.phase)) return;
  if (sheet.open) sheet.close();
  run.phase = root.dataset.race = "flying";
  canvas.focus({ preventScroll: true });
  audioFlight("start", run);
  wake();
}
function finishFlight(r) {
  resetPilot();
  const v = bestFlights[r.index],
    medal = flightMedal(r.hits);
  const better = !v || medal > earned(v) || (medal === earned(v) && r.points > v.score);
  if (better) {
    bestFlights[r.index] = { score: r.points, history: r.history.slice() };
    try {
      localStorage.setItem("astra63.flights", JSON.stringify(bestFlights));
    } catch {}
  }
  audioFlight("finish", r);
  root.dataset.race = r.phase;
  const all = nextUnplayed() < 0;
  const headline = all && medal ? "Series complete" : medal ? medalName[medal] + " medal" : "Flight complete";
  const hint = medal
    ? all
      ? "All six worlds are in tune. Play the finale to hear your flights."
      : bestFlights.filter(earned).length + " / 6 medals · Earn all six to hear the finale."
    : "Hit 14 gates to medal. Hold Focus to slow time, then steer for the diamond.";
  brief(
    headline,
    "<strong>" +
      r.points.toLocaleString() +
      " pts</strong>" +
      r.hits +
      "/24 gates · " +
      r.perfect +
      " perfect · " +
      r.longest +
      " in a row<p>" +
      hint +
      "</p>",
    !medal ? "Try again" : all ? "Play finale" : "Next flight",
    !medal ? () => enterCourse(r.index) : all ? startFinale : () => enterCourse(nextUnplayed()),
  );
  $("#retry").hidden = !medal;
}
function brief(title, summary, label, action) {
  prepareSheet();
  $("#guide").hidden = $("#records").hidden = $("#close").hidden = true;
  $("#sheetTitle").textContent = title;
  $("#raceSheet").hidden = $("#retry").hidden = false;
  sheet.classList.add("briefing");
  $("#summary").innerHTML = summary;
  $("#continue").textContent = label;
  $("#continue").onclick = action;
  sheet.showModal();
  $("#continue").focus();
}
function pauseRun() {
  if (run?.phase !== "flying") return;
  resetPilot();
  audioFlight("stop");
  run.phase = root.dataset.race = "paused";
  brief(
    "Flight paused",
    labels[run.route.world] +
      " · " +
      run.hits +
      " / 24 gates<p>Steer with WASD, arrows or drag. Hold Space to focus or Shift to boost. Hit the inner diamonds to double your points.</p>",
    "Resume",
    launchRun,
  );
}
function leaveTrack() {
  const r = run;
  if (!r) return;
  resetPilot();
  clearAir();
  audioFlight("stop");
  sheet.close();
  // Preserve the actual longitude, altitude and course of the last gate.
  const g = ground;
  Object.assign(g, trackFrame(r.distance, r.x, g.R));
  g.altitude = 0;
  g.gliding = true;
  g.glideBlend = 1;
  g.lift = max(2, r.height(r.distance) + r.y - g.terrain.height(g.n) - 1.75);
  g.pitch = -0.15;
  g.yaw = 0;
  g.ceiling = clamp(g.lift, 14, 88);
  g.goal = nextLandmark(g);
  g.home = { name: "Flight exit", n: g.n.slice() };
  run = null;
  delete root.dataset.race;
  root.dataset.state = "surface";
  $("#surfaceUI").hidden = false;
  $("#flight").hidden = true;
  $("#location").textContent = labels[g.i];
  refreshGlideUI();
  wake();
}
function passGate(result) {
  const r = run;
  r.burst = { ...result, time: r.elapsed };
  const el = $("#hitCue");
  el.hidden = false;
  el.dataset.grade = result.grade;
  el.textContent = result.grade
    ? (result.grade === 2 ? "Perfect" : "In tune") + "  +" + result.points
    : "Miss";
  audioFlight("gate", r, result);
}
function tickFlight(t, dt) {
  const r = run;
  if (!r) return;
  const active = r.phase === "flying";
  if (active) {
    const input = {
      x:
        Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft")),
      y: Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown")),
      boost: keys.has("ShiftLeft") || keys.has("ShiftRight") || r.boostKey,
      focus: keys.has("Space") || r.focusKey,
      target: r.target,
    };
    flyCourse(r, input, dt, passGate);
    audioFlight("update", r);
    $("#boostHold").classList.toggle("active", r.boost > 0.4);
    $("#focusHold").classList.toggle("active", !!r.slowing);
  }
  courseFrame(r, dt);
  if (r.burst) {
    const age = r.elapsed - r.burst.time;
    $("#hitCue").style.opacity = clamp((0.87 - age) * 4);
  }
  if (r.drawn !== r.history.length) {
    r.drawn = r.history.length;
    setText($("#scoreNumber"), r.points.toLocaleString());
    setText($("#chain"), r.chain > 1 ? r.chain + " chain" : "Points");
    setText($("#gateCount"), r.hits + " / 24 gates");
    Array.from($("#strips").children).forEach(
      (el, j) => (el.className = j === r.drawn ? "beat" : ["missed", "played", "centre"][r.history[j]] || ""),
    );
  }
  $("#fuel").style.transform = "scaleX(" + r.focus + ")";
  setText($("#speedValue"), Math.round(r.speed));
  if (active && r.phase === "finished") finishFlight(r);
}
$("#cancelRun").onclick = showTitle;
$("#go").onclick = launchRun;
$("#hold").onclick = pauseRun;
$("#retry").onclick = () => enterCourse(courseIndex);
$("#backHome").onclick = showTitle;
$("#landHere").onclick = leaveTrack;
window.addEventListener("blur", pauseRun);
sheet.addEventListener("cancel", (ev) => {
  if (!run) return;
  ev.preventDefault();
  if (run.phase === "paused") launchRun();
  else showTitle();
});
for (const [id, prop] of [
  ["#boostHold", "boostKey"],
  ["#focusHold", "focusKey"],
]) {
  const el = $(id);
  el.onpointerdown = (ev) => {
    if (run?.phase !== "flying") return;
    ev.preventDefault();
    el.setPointerCapture(ev.pointerId);
    run[prop] = true;
  };
  el.onlostpointercapture = () => {
    if (run) run[prop] = false;
  };
}
root.addEventListener("pointerdown", (ev) => {
  if (!run || ev.button !== 0 || sheet.open || ev.target.closest("button") || run.pointer) return;
  if (run.phase === "ready") launchRun();
  if (run.phase !== "flying") return;
  ev.preventDefault();
  root.setPointerCapture(ev.pointerId);
  run.pointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, sx: run.x, sy: run.y };
});
root.addEventListener("pointermove", (ev) => {
  const start = run?.pointer;
  if (start?.id !== ev.pointerId) return;
  const ratio = 86 / min(670, W, H);
  run.target = {
    x: clamp(start.sx + (ev.clientX - start.x) * ratio, -29, 29),
    y: clamp(start.sy - (ev.clientY - start.y) * ratio, -17, 17),
  };
  // A stroke against an edge should reverse immediately.
  if (abs(run.target.x) === 29) {
    start.x = ev.clientX;
    start.sx = run.target.x;
  }
  if (abs(run.target.y) === 17) {
    start.y = ev.clientY;
    start.sy = run.target.y;
  }
});
root.addEventListener("lostpointercapture", (ev) => {
  if (run?.pointer?.id === ev.pointerId) run.target = run.pointer = null;
});
function flightKeysDown(ev) {
  const code = ev.code;
  if (sheet.open) return false;
  if (isTitle || run || finale) {
    if (code === "Tab" || (["Space", "Enter"].includes(code) && ev.target.closest?.("button"))) return true;
    ev.preventDefault();
    if (finale) {
      if (!ev.repeat && ["Escape", "Enter", "Space"].includes(code)) endFinale();
      return true;
    }
    if (run) {
      if (code === "Escape" && !ev.repeat) {
        if (run.phase === "ready") showTitle();
        else pauseRun();
        return true;
      }
      if (code === "KeyR" && !ev.repeat) {
        enterCourse(courseIndex);
        return true;
      }
      if (code === "KeyM" && !ev.repeat) {
        $("#sound").click();
        return true;
      }
      if (
        code === "Enter" ||
        code === "Space" ||
        code.startsWith("Arrow") ||
        flightKeys.includes(code) ||
        code.startsWith("Shift")
      ) {
        if (run.phase === "ready") {
          launchRun();
          if (code === "Space") return true;
        }
        keys.add(code);
        if (!code.startsWith("Shift") && code !== "Space") run.target = null;
      }
      return true;
    }
    if (ev.repeat) return true;
    if (code === "ArrowLeft") pickCourse(courseIndex - 1, true);
    if (code === "ArrowRight") pickCourse(courseIndex + 1, true);
    if (code === "Enter" || code === "Space") enterCourse(courseIndex);
    if (code === "KeyJ") openSheet(true);
    if (code === "KeyM") $("#sound").click();
    if (code === "Slash") openSheet(false);
    if (code === "KeyH") freeSpace();
    if (/^Digit[1-6]$/.test(code)) freeSpace(+code.slice(-1) - 1);
    if (code === "KeyL") {
      freeSpace();
      changeAltitude();
    }
    return true;
  }
  if (code === "KeyX" && ground && !ground.flight && !passage) {
    if (!ev.repeat) fireScan();
    return true;
  }
  if (code === "KeyF" && !passage && !ev.repeat) {
    if (document.pointerLockElement) document.exitPointerLock();
    else if (canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock()?.catch(() => notify("Drag to look around"));
      } catch {
        notify("Drag to look around");
      }
    } else notify("Drag to look around");
    return true;
  }
  if (code === "Escape" && !ev.repeat && mixer.hidden && !document.pointerLockElement) {
    showTitle();
    return true;
  }
  return false;
}
let finale = null;
