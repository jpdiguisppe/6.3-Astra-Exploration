// Surface coordinates are in metres. Each landing gets its own local reference frame.
let ground = null,
  passage = null,
  selectedWorld = 0;
const regions = [
  "Verdant highlands",
  "Ice fields",
  "Basalt valley",
  "Violet basin",
  "Amber dunes",
  "Tidal flats",
];
const markers = [
  "Verdant Crown",
  "Glacier Gate",
  "Cinder Organ",
  "Spore Cathedral",
  "Sun Dial",
  "Tidal Spiral",
];
const discovered = new Set();
try {
  for (const i of JSON.parse(localStorage.getItem("astra63.discoveries") || "[]")) {
    if (Number.isInteger(i) && i >= 0 && i < 6) discovered.add(i);
  }
} catch {}

function groundProgram(gl, vs, fs) {
  const pr = gl.createProgram();
  for (const [stage, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(stage);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(pr, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  return pr;
}

function landingTarget() {
  if (mode === "fly") {
    let best = null,
      dist = Infinity;
    for (const p of bodies) {
      const diff = sub(p.pos, cam.eye),
        range = len(diff) - p.r;
      if (range < dist && (range < 2.5 || dot(unit(diff), cam.fwd) > 0.89)) {
        dist = range;
        best = p;
      }
    }
    if (best) return best.i;
  }
  return selectedWorld;
}
function changeAltitude() {
  if (passage || sheet.open) return;
  const depart = !!ground,
    i = depart ? ground.i : landingTarget();
  selectedWorld = i;
  releaseKeys();
  dismissMenus();
  drag = null;
  hover = -2;
  pointerMap.clear();
  canvas.focus({ preventScroll: true });
  tooltip.hidden = true;
  $(".marker").hidden = true;
  if (!depart) {
    const close = mode === String(i);
    visit(i);
    transition.end.distance = bodies[i].r * 1.128;
    goal = transition.end.distance;
    transition.duration = reduced.matches ? 0 : close ? 0.93 : 1.1;
  }
  passage = { depart, i, start: performance.now() / 1000, step: 0 };
  root.dataset.state = "transfer";
  $("#flight").hidden = true;
  $("#surfaceUI").hidden = true;
  $(".readout").classList.add("active");
  $("#phase").textContent = depart ? "Ascent" : "Descent";
  $("#location").textContent = labels[i];
  $("#details").textContent = regions[i];
  status.textContent = depart ? "Returning to orbit" : "Landing on " + labels[i];
  wake();
}
function enterGround(i) {
  const sky = createHorizon(i),
    terrain = createTerrain(i, sky.sun);
  const scenery = createScenery(i, terrain.height, sky.sun);
  ground = {
    i,
    sky,
    terrain,
    scenery,
    x: 0,
    z: 0,
    yaw: 0,
    pitch: -0.013,
    vy: 0,
    dy: 0,
    dx: 0,
    dz: 0,
    bob: 0,
    altitude: 26,
    edge: false,
  };
}
function leaveGround() {
  if (gl) {
    for (const module of [ground.sky, ground.terrain, ground.scenery]) module.dispose(gl);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }
  ground = null;
}
function restoreOrbitUI() {
  delete root.dataset.view;
  root.dataset.state = "orbit";
  $("#flight").hidden = false;
  $("#surfaceUI").hidden = true;
  $(".marker").hidden = true;
  $("#veil").style.opacity = 0;
  updateInstruments();
}
function advancePassage(t) {
  const a = passage;
  const duration = reduced.matches ? 0.05 : 1.17;
  const u = clamp((t - a.start) / duration);
  const fade = (x) => x * x * (3 - 2 * x);
  const veil = $("#veil");
  if (a.step === 0) {
    if (a.depart) ground.altitude = 26 * u * u;
    veil.style.opacity = fade(clamp((u - 0.62) / 0.38));
    if (u < 1) return;
    a.step = 1;
    a.start = t;
    transition = null;
    if (!a.depart) {
      enterGround(a.i);
    } else {
      leaveGround();
      distance = bodies[a.i].r * 1.128;
      goal = distance;
      mode = select.value = String(a.i);
      offset = 0;
      cameraChanged = true;
      pilot(t, 0.01);
      passage = null;
      visit(a.i);
      passage = a;
      transition.duration = reduced.matches ? 0 : 1.07;
    }
  } else {
    if (ground) ground.altitude = 26 * (1 - u) ** 2.65;
    veil.style.opacity = 1 - fade(clamp(u * 2.2));
    if (u < 1) return;
    passage = null;
    if (ground) {
      root.dataset.state = "surface";
      $("#surfaceUI").hidden = false;
      $("#phase").textContent = "On foot";
      $("#location").textContent = labels[ground.i];
      $("#details").textContent = regions[ground.i];
      status.textContent = "Landed on " + labels[ground.i];
    } else restoreOrbitUI();
  }
}

const stick = { x: 0, z: 0, id: null };
function releaseStick() {
  stick.x = stick.z = 0;
  stick.id = null;
  $("#joy div").style.transform = "";
}
function steer(ev) {
  if (stick.id !== ev.pointerId) return;
  const rect = $("#joy").getBoundingClientRect(),
    dx = ev.clientX - rect.left - rect.width / 2,
    dy = ev.clientY - rect.top - rect.height / 2;
  const factor = max(32, hypot(dx, dy));
  stick.x = dx / factor;
  stick.z = -dy / factor;
  $("#joy div").style.transform = "translate(" + stick.x * 32 + "px," + -stick.z * 32 + "px)";
}
$("#joy").addEventListener("pointerdown", (ev) => {
  ev.preventDefault();
  stick.id = ev.pointerId;
  ev.currentTarget.setPointerCapture(ev.pointerId);
  steer(ev);
});
$("#joy").addEventListener("pointermove", steer);
for (const e of ["pointerup", "pointercancel", "lostpointercapture"])
  $("#joy").addEventListener(e, releaseStick);
function jump() {
  if (!ground || passage || ground.dy > 0 || ground.vy > 0) return;
  ground.vy = 5.8;
}
function turnGround(dx, dy) {
  ground.yaw += (dx * 2.5) / min(W, H);
  ground.pitch = clamp(ground.pitch + (dy * 2.5) / min(W, H), -1.3, 1.25);
}
function collect(i) {
  discovered.add(i);
  try {
    localStorage.setItem("astra63.discoveries", JSON.stringify([...discovered]));
  } catch {}
  updateRecords();
  if (playing) {
    const now = inst.now();
    [i, (i + 2) % 6, (i + 4) % 6].forEach((note, j) => inst.hit(note, now + j * 0.13, 0.8));
  }
  notify(
    discovered.size === 6
      ? "All six landmarks discovered"
      : markers[i] + " discovered · " + discovered.size + " / 6",
  );
}
function walkSurface(dt) {
  const g = ground;
  if (passage || sheet.open) return;
  const key = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  g.yaw += key("ArrowRight", "ArrowLeft") * dt * 1.8;
  g.pitch = clamp(g.pitch + key("ArrowDown", "ArrowUp") * dt * 1.47, -1.3, 1.25);
  const forward = key("KeyW", "KeyS") + stick.z,
    side = key("KeyD", "KeyA") + stick.x;
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight") || hypot(stick.z, stick.x) > 0.95;
  const speed = (boost ? 9.5 : 4.9) / max(1, hypot(forward, side));
  const smooth = 1 - Math.exp(-dt * 13);
  g.dx += ((sin(g.yaw) * forward + cos(g.yaw) * side) * speed - g.dx) * smooth;
  g.dz += ((-cos(g.yaw) * forward + sin(g.yaw) * side) * speed - g.dz) * smooth;
  const length = hypot(g.dx, g.dz) * dt;
  g.bob += length * 2.22;
  const steps = max(1, Math.ceil(length / 0.16));
  for (let n = 0; n < steps; n++) {
    let x = g.x + (dt * g.dx) / steps,
      z = g.z + (dt * g.dz) / steps;
    for (const obj of g.scenery.obstacles) {
      const dx = x - obj.x,
        dz = z - obj.z,
        r = obj.r + 0.32,
        d2 = dx * dx + dz * dz;
      if (d2 < r * r && d2 > 0.000001) {
        const push = r / sqrt(d2) - 1;
        x += dx * push;
        z += dz * push;
      }
    }
    const range = hypot(x, z),
      scale = 155 / max(155, range);
    g.x = x * scale;
    g.z = z * scale;
    if (range > 153 && !g.edge) {
      g.edge = true;
      notify("Survey boundary · Turn back toward the landing site");
    }
    if (range < 148) g.edge = false;
  }
  g.vy -= dt * [10, 8.9, 11.5, 7.1, 10.5, 9.3][g.i];
  g.dy = max(0, g.dy + g.vy * dt);
  if (g.dy === 0) g.vy = 0;
  const mark = g.scenery.landmark;
  if (!discovered.has(g.i) && hypot(mark.x - g.x, mark.z - g.z) <= 10) collect(g.i);
}
function surfaceView(g) {
  const bob = reduced.matches || g.dy ? 0 : 0.033 * sin(g.bob) * min(1, hypot(g.dx, g.dz) / 4);
  const h = g.terrain.height(g.x, g.z) + 1.75 + g.altitude + g.dy + bob;
  const eye = [g.x, h, g.z],
    a = g.yaw,
    b = g.pitch + g.altitude * 0.011;
  const right = [cos(a), 0, sin(a)],
    up = [sin(a) * sin(b), cos(b), -cos(a) * sin(b)];
  const fwd = [sin(a) * cos(b), -sin(b), -cos(a) * cos(b)];
  const tan = Math.tan((32 * PI) / 180),
    aspect = W / H;
  const vp = new Float32Array(16);
  // Perspective transform, looking along the positive camera forward vector.
  const near = 0.045,
    far = 1250,
    A = (far + near) / (far - near),
    B = (-2 * far * near) / (far - near);
  const X = gain(right, 1 / (tan * aspect)),
    Y = gain(up, 1 / tan);
  for (let k = 0; k < 3; k++) vp.set([X[k], Y[k], A * fwd[k], fwd[k]], 4 * k);
  vp.set([-dot(eye, X), -dot(eye, Y), B - A * dot(eye, fwd), -dot(eye, fwd)], 12);
  return {
    vp,
    eye,
    right,
    up,
    fwd,
    tan,
    aspect,
    sun: g.sky.sun,
    fog: g.sky.fog,
    time: sceneTime,
    skyTexture: renderer.textures?.[-2],
    planetTexture: renderer.textures?.[[5, 0, 4, 1, 3, 2][g.i]],
  };
}
function landmarkHUD(view, g) {
  const el = $(".marker"),
    m = g.scenery.landmark,
    dx = m.x - g.x,
    dz = m.z - g.z,
    range = hypot(dx, dz);
  const found = discovered.has(g.i);
  $("#details").textContent = g.edge ? "Survey boundary" : found ? m.name + " · Logged" : regions[g.i];
  if (found && range <= 12) {
    el.hidden = true;
    return;
  }
  const bearing = mod(Math.atan2(dx, -dz) - g.yaw + PI, TAU) - PI;
  const wide = W >= 660;
  const pad = wide ? 137 : 57;
  const x = clamp(W / 2 + (Math.tan(clamp(bearing, -1.47, 1.47)) * H * 0.5) / view.tan, pad, W - pad);
  const arrow = x <= pad ? "‹ " : x >= W - pad ? " ›" : "";
  const name = wide ? m.name + " · " : "";
  el.querySelector("span").textContent =
    (x <= pad ? arrow : "") + name + Math.round(range) + " m" + (x >= W - pad ? arrow : "");
  el.style.left = x + "px";
  el.style.top = clamp(H * 0.148, 100, H * 0.36) + "px";
  el.hidden = false;
}
function renderSurface() {
  const g = ground,
    view = surfaceView(g);
  if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    g.sky.draw(gl, view);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    g.terrain.draw(gl, view);
    g.scenery.draw(gl, view);
  } else drawSurface2D(view, g, canvas);
  if (!passage) landmarkHUD(view, g);
}
