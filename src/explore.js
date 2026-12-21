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
// IDs 0–5 preserve discoveries from the original six landing areas.
const siteId = (i, j) => i + j * labels.length;
const totalSites = labels.length * surfaceSiteNames(0).length;
const foundHere = (i) => surfaceSiteNames(i).filter((_, j) => discovered.has(siteId(i, j))).length;
const glideHeight = 29;
const discovered = new Set();
try {
  for (const i of JSON.parse(localStorage.getItem("astra63.discoveries") || "[]")) {
    if (Number.isInteger(i) && i >= 0 && i < totalSites) discovered.add(i);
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
  if (passage || ground?.flight || sheet.open) return;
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
    R = worldRadii[i],
    terrain = createTerrain(i, sky.sun, R);
  const scenery = createScenery(i, terrain.height, sky.sun, R);
  ground = {
    i,
    sky,
    terrain,
    scenery,
    R,
    n: landingSite.n,
    home: landingSite,
    north: [0, 0, -1],
    goal: null,
    gliding: false,
    glideBlend: 0,
    ceiling: glideHeight,
    lift: 0,
    yaw: 0,
    pitch: -0.013,
    vy: 0,
    dy: 0,
    dx: 0,
    dz: 0,
    bob: 0,
    altitude: 26,
  };
  ground.goal = nextLandmark(ground);
}
function nextLandmark(g) {
  let nearest = null,
    distance = Infinity;
  g.scenery.sites.forEach((site, j) => {
    if (discovered.has(siteId(g.i, j))) return;
    const range = arcDistance(g, site);
    if (range < distance) {
      nearest = site;
      distance = range;
    }
  });
  return nearest;
}
function leaveGround() {
  if (ground.flight) endApproach(ground);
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
      // The pilot may have crossed the globe while the planet kept spinning.
      const outward = planetFrame(a.i, planetTime(a.i)).toSpace(ground.n);
      yaw = Math.atan2(outward[0], outward[2]);
      pitch = Math.asin(clamp(outward[1], -1, 1));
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
      refreshGlideUI();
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
  if (!ground || passage || ground.gliding || ground.lift || ground.dy > 0 || ground.vy > 0) return;
  ground.vy = 5.8;
}
function turnGround(dx, dy) {
  if (ground.flight) {
    const scale = 1.65 / min(W, H);
    steerApproach(ground.flight, dx * scale, dy * scale);
    return;
  }
  ground.yaw += (dx * 2.5) / min(W, H);
  ground.pitch = clamp(ground.pitch + (dy * 2.5) / min(W, H), -1.3, 1.25);
}
function collect(i, j) {
  discovered.add(siteId(i, j));
  try {
    localStorage.setItem("astra63.discoveries", JSON.stringify([...discovered]));
  } catch {}
  // Advance the compass without rotating the player or replacing a custom pin.
  if (ground.goal === ground.scenery.sites[j]) ground.goal = nextLandmark(ground);
  updateRecords();
  if ((playing || (typeof sfxOn !== "undefined" && sfxOn)) && inst.start())
    inst.tone(landmarkPitches[i][j], inst.now(), 1.06);
  if (discovered.size === totalSites) {
    openSheet(true);
    return;
  }
  const name = surfaceSiteNames(i)[j];
  const progress =
    foundHere(i) === ground.scenery.sites.length
      ? labels[i] + " complete"
      : discovered.size === 1
        ? "Hear your first note in the flight log"
        : discovered.size + " / " + totalSites + " notes";
  notify(name + " · " + progress);
}
function refreshGlideUI() {
  const flying = ground.gliding;
  $("#phase").textContent = flying ? "Gliding" : "On foot";
  const lift = $("#lift");
  $("#lift span").textContent = flying ? "Ascend" : "Take off";
  lift.title = flying ? "Climb into space (hold E)" : "Take off (L)";
  $("#glide span").textContent = flying ? "Touch down" : "Glide";
  $("#glide").setAttribute("aria-pressed", String(flying));
  $("#leap").hidden = flying;
  $("#stride").textContent = flying ? "Steer" : "Walk";
  $("#pace").textContent = flying ? "Boost" : "Run";
  $("#jumpHint").hidden = flying;
  $("#glideHint").hidden = !flying;
}
function toggleGlide() {
  if (!ground || passage || sheet.open) return;
  ground.gliding = !ground.gliding;
  ground.lift += ground.dy;
  ground.dy = ground.vy = ground.dx = ground.dz = 0;
  refreshGlideUI();
  canvas.focus({ preventScroll: true });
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
  const pace = g.gliding ? (boost ? 76 : 36) : boost ? 9.5 : 4.9;
  const speed = pace / max(1, hypot(forward, side));
  const smooth = 1 - Math.exp(-dt * 13);
  g.dx += ((sin(g.yaw) * forward + cos(g.yaw) * side) * speed - g.dx) * smooth;
  g.dz += ((cos(g.yaw) * forward - sin(g.yaw) * side) * speed - g.dz) * smooth;
  const length = hypot(g.dx, g.dz) * dt;
  const startHeight = g.gliding ? g.terrain.height(g.n) : 0;
  travel(g, length);
  if (g.gliding || g.lift > 0) {
    // Keep camera tilt steady as the clearance varies over uneven ground.
    if (g.gliding) {
      g.ceiling = clamp((g.ceiling ?? glideHeight) + key("KeyE", "KeyQ") * dt * 27, 14, 88);
      const above = max(0, g.lift + startHeight - g.terrain.height(g.n));
      const blend = 1 - Math.exp(-dt * 4);
      g.lift = above + (g.ceiling - above) * blend;
      g.glideBlend += (1 - g.glideBlend) * blend;
      if (g.ceiling >= 86 && g.lift > 68 && keys.has("KeyE")) {
        startClimb(g);
        return;
      }
    } else {
      const remaining = max(0, g.lift - dt * max(4, g.lift * 4.8));
      g.glideBlend *= remaining / g.lift;
      g.lift = remaining;
    }
    if (g.gliding || g.lift > 0) return;
  }
  g.bob += length * 2.22;
  g.vy -= dt * [10, 8.9, 11.5, 7.1, 10.5, 9.3][g.i];
  g.dy = max(0, g.dy + g.vy * dt);
  if (g.dy === 0) g.vy = 0;
  g.scenery.sites.forEach((site, j) => {
    if (!discovered.has(siteId(g.i, j)) && arcDistance(g, site) <= 10) collect(g.i, j);
  });
}
function surfaceView(g, flightAxes = null, terrainWeight = 1) {
  const bob = reduced.matches || g.dy || g.lift ? 0 : 0.033 * sin(g.bob) * min(1, hypot(g.dx, g.dz) / 4);
  const h = g.terrain.height(g.n) + 1.75 + g.altitude + g.dy + g.lift + bob;
  const eye = gain(g.n, g.R + h),
    east = tangentEast(g),
    a = g.yaw,
    b = clamp(g.pitch + g.altitude * 0.011 + g.glideBlend * 0.44, -1.43, 1.48);
  // The sky is rendered with local vertical as +Y. Transform the same axes
  // into the planet's frame for geometry, sunlight and the software renderer.
  const localToWorld = ([x, y, z]) => plus(plus(gain(east, x), gain(g.n, y)), gain(g.north, -z));
  const worldToLocal = (v) => [dot(v, east), dot(v, g.n), -dot(v, g.north)];
  const skyAxes = flightAxes
    ? {
        right: worldToLocal(flightAxes.right),
        up: worldToLocal(flightAxes.up),
        fwd: worldToLocal(flightAxes.fwd),
      }
    : {
        right: [cos(a), 0, sin(a)],
        up: [sin(a) * sin(b), cos(b), -cos(a) * sin(b)],
        fwd: [sin(a) * cos(b), -sin(b), -cos(a) * cos(b)],
      };
  const right = localToWorld(skyAxes.right),
    up = localToWorld(skyAxes.up),
    fwd = localToWorld(skyAxes.fwd);
  const orbitTan = 0.5 / 0.988;
  const tan = orbitTan + (Math.tan((32 * PI) / 180) - orbitTan) * terrainWeight,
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
    altitude: g.altitude + g.lift + g.dy,
    eye,
    right,
    up,
    fwd,
    tan,
    aspect,
    sun: localToWorld(g.sky.sun),
    localToWorld,
    skyAxes,
    // Sine of the depression angle from the local horizontal to the limb.
    horizonDrop: sqrt(1 - (g.R / (g.R + g.lift + g.altitude)) ** 2),
    fog: g.sky.fog,
    time: sceneTime,
    skyTexture: renderer.textures?.[-2],
    planetTexture: renderer.textures?.[[5, 0, 4, 1, 3, 2][g.i]],
  };
}
function landmarkHUD(view, g) {
  const el = $(".marker"),
    m = g.goal,
    range = m ? arcDistance(g, m) : 0;
  const j = g.scenery.sites.indexOf(m);
  const found = j >= 0 && discovered.has(siteId(g.i, j));
  const home = Math.round(arcDistance(g, g.home));
  const details = home + " m from landing · " + foundHere(g.i) + "/4";
  if ($("#details").textContent !== details) $("#details").textContent = details;
  if ((found && range <= 12) || (j < 0 && range <= 3)) {
    el.hidden = true;
    return;
  }
  const bearing = mod(course(g, m) - g.yaw + PI, TAU) - PI;
  if (g.gliding && !found && j >= 0 && range <= 10) {
    el.querySelector("span").textContent = "Touch down to record " + m.name;
    el.style.left = "50%";
    el.style.top = clamp(H * 0.148, 100, H * 0.36) + "px";
    el.hidden = false;
    return;
  }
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
function renderSurface(t) {
  const g = ground;
  if (g.flight) {
    const { view, fraction } = approachView(g);
    // Match the field of view of the orbit and surface renderers throughout
    // the blend. Restore it before handing control back to space navigation.
    const zoom = cam.zoom;
    cam.zoom = H / (2 * view.tan);
    try {
      renderApproach(g, view, t, fraction);
    } finally {
      cam.zoom = zoom;
    }
    return;
  }
  const view = surfaceView(g);
  drawGround(g, view);
  if (!passage) {
    landmarkHUD(view, g);
    scanOverlay(g, view);
  }
}
function drawGround(g, view) {
  if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    g.sky.draw(gl, { ...view, ...view.skyAxes });
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    g.terrain.draw(gl, view, g.scenery);
    g.scenery.draw(gl, view);
  } else drawSurface2D(view, g, canvas);
}
