// The orbit scene uses astronomical display units. At the atmosphere we switch
// to planet-centred metres while retaining the incoming eye and camera axes.
const entryRadius = 1.58;
let tracking = null;
const spinPause = new Float64Array(labels.length);
function planetTime(i) {
  if (ground?.flight && ground.i === i) return ground.flight.spin;
  if (tracking?.p.i === i) return tracking.spin;
  return sceneTime - (spinPause[i] || 0);
}
function trackBody(p) {
  // Keep the point under the sight stationary relative to the ship as a
  // selected planet moves through its musical orbit.
  if (tracking) spinPause[tracking.p.i] = sceneTime - tracking.spin;
  tracking = p && p.i >= 0 ? { p, last: p.pos.slice(), spin: planetTime(p.i) } : null;
}
function followBody() {
  if (!tracking) return;
  const { p, last } = tracking;
  cam.eye = plus(cam.eye, sub(p.pos, last));
  tracking.last = p.pos.slice();
  if (len(sub(cam.eye, p.pos)) > max(4.8, p.r * 7, ((5.5 * H) / W) * p.r)) trackBody(null);
}

// Sweep the entire movement segment so that boosting, pinching and low frame
// rates cannot skip a small planet. A tangent flyby stays in free flight.
function intercept(start, end, planets) {
  const delta = sub(end, start),
    length = len(delta);
  if (length < 1e-8) return null;
  const dir = gain(delta, 1 / length);
  let first = null;
  for (const p of planets) {
    const from = sub(start, p.pos),
      along = -dot(from, dir);
    if (along <= 0) continue;
    const across2 = max(0, dot(from, from) - along * along);
    if (across2 > p.r * p.r) continue;
    const at = max(0, along - sqrt((p.r * entryRadius) ** 2 - across2));
    if (at > length || (first && at >= first.at)) continue;
    first = { p, at, offset: plus(from, gain(dir, at)) };
  }
  return first;
}

function approachCross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
// Minimal rotation that brings the incoming camera upright at ground level.
function levelAxes(f, n, amount) {
  const c = clamp(dot(f.up, n), -1, 1),
    k = approachCross(f.up, n);
  if (amount <= 0 || c > 1 - 1e-12) return f;
  const axis = len(k) < 1e-5 ? f.right : unit(k);
  const a = amount * Math.acos(c);
  const rotate = (v) =>
    plus(
      plus(gain(v, cos(a)), gain(approachCross(axis, v), sin(a))),
      gain(axis, dot(axis, v) * (1 - cos(a))),
    );
  return { right: rotate(f.right), up: rotate(f.up), fwd: rotate(f.fwd) };
}
function beginApproach(hit, cruise) {
  const { p, offset: relative } = hit,
    i = p.i,
    spin = planetTime(i),
    frame = planetFrame(i, spin);
  enterGround(i);
  const g = ground;
  g.n = unit(frame.toLocal(relative));
  if (keys.has("KeyQ") || keys.has("KeyE")) heldVerticalAxis ??= [0, 1, 0];
  const radius = (len(relative) * g.R) / p.r;
  g.flight = {
    frame,
    spin,
    radius,
    cruise,
    speed: 0,
    right: frame.toLocal(cam.right),
    up: frame.toLocal(cam.up),
    fwd: frame.toLocal(cam.fwd),
  };
  g.north = unit(levelAxes(g.flight, g.n, 1).fwd);
  g.altitude = max(0, radius - g.R - g.terrain.height(g.n) - 1.75);
  selectedWorld = i;
  mode = select.value = "fly";
  transition = null;
  trackBody(null);
  flyStep = 0;
  vel = vec();
  hover = -2;
  tooltip.hidden = true;
  if (drag) {
    drag.p = drag.hit = null;
    drag.moved = true;
  }
  root.dataset.state = "approach";
  $("#flight").hidden = true;
  $("#surfaceUI").hidden = false;
  $(".readout").classList.add("active");
  $("#phase").textContent = "Approach";
  $("#location").textContent = labels[i];
  status.textContent = "Entering " + labels[i] + " atmosphere";
  wake();
}
function steerApproach(f, x, y) {
  // Keep the frame orthogonal even when aiming straight down at a pole.
  if (x) {
    f.fwd = unit(plus(gain(f.fwd, cos(x)), gain(f.right, sin(x))));
    f.right = unit(approachCross(f.fwd, f.up));
  }
  if (y) {
    f.fwd = unit(sub(gain(f.fwd, cos(y)), gain(f.up, sin(y))));
    f.up = unit(approachCross(f.right, f.fwd));
  }
}
function syncOrbitCamera(g) {
  const p = bodies[g.i],
    f = g.flight;
  cam.eye = plus(p.pos, gain(f.frame.toSpace(g.n), (f.radius * p.r) / g.R));
  cam.right = f.frame.toSpace(f.right);
  cam.up = f.frame.toSpace(f.up);
  cam.fwd = f.frame.toSpace(f.fwd);
}
function endApproach(g) {
  spinPause[g.i] = sceneTime - g.flight.spin;
  g.flight = null;
  disposeApproach();
}
function pullAway(g) {
  syncOrbitCamera(g);
  if (keys.has("KeyQ") || keys.has("KeyE")) heldVerticalAxis ??= g.flight.frame.toSpace(g.n);
  pitch = -Math.asin(clamp(cam.fwd[1], -1, 1));
  yaw = Math.atan2(-cam.fwd[0], -cam.fwd[2]);
  const r0 = [cos(yaw), 0, -sin(yaw)];
  orbitalRoll = Math.atan2(dot(cam.right, approachCross(r0, cam.fwd)), dot(cam.right, r0));
  trackBody(bodies[g.i]);
  endApproach(g);
  leaveGround();
  restoreOrbitUI();
  status.textContent = "Free flight";
}
function touchDown(g) {
  // Keep the location the pilot chose, with just enough clearance to stand
  // beside a rock or tree when the approach would end inside solid geometry.
  for (let k = 0; k < 5; k++) {
    const n = avoidObstacles(g, g.n);
    if (n === g.n) break;
    relocate(g, n);
  }
  const forward = levelAxes(g.flight, g.n, 1).fwd;
  g.yaw = Math.atan2(dot(forward, tangentEast(g)), dot(forward, g.north));
  g.pitch = 0;
  g.altitude = 0;
  g.home = { name: landingSite.name, n: g.n.slice() };
  g.goal = nextLandmark(g);
  endApproach(g);
  releaseKeys();
  root.dataset.state = "surface";
  refreshGlideUI();
  status.textContent = "Landed on " + labels[g.i];
  canvas.focus({ preventScroll: true });
}
function flyApproach(g, dt) {
  const f = g.flight;
  if (sheet.open) return;
  const key = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  steerApproach(f, key("ArrowRight", "ArrowLeft") * dt * 1.3, key("ArrowDown", "ArrowUp") * dt * 1.3);
  const thrust = key("KeyW", "KeyS") + stick.z,
    side = key("KeyD", "KeyA") + stick.x,
    liftKey = key("KeyE", "KeyQ");
  if (thrust || side || liftKey) f.assisted = false;
  const rise = liftKey || (f.assisted ? 1 : 0);
  if (thrust || rise) f.cruise = 0;
  const vertical = heldVerticalAxis ? f.frame.toLocal(heldVerticalAxis) : g.n;
  const vector = plus(plus(gain(f.fwd, thrust || f.cruise), gain(f.right, side)), gain(vertical, rise));
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
  // Fly along the incoming ray. Slow continuously for a soft touchdown;
  // sample the actual triangular terrain along each step, including ridges.
  const speed = min(g.R * (boost ? 1.25 : 0.65), 10 + g.altitude * (boost ? 2.25 : 1.02));
  const step = gain(vector, (dt * speed) / max(1, len(vector)));
  f.speed = len(step) / dt;
  const steps = max(1, Math.ceil(len(step) / 0.75));
  const start = gain(g.n, f.radius);
  for (let j = 1; j <= steps; j++) {
    const point = plus(start, gain(step, j / steps));
    f.radius = len(point);
    relocate(g, gain(point, 1 / f.radius));
    g.altitude = f.radius - g.R - g.terrain.height(g.n) - 1.75;
    if (g.altitude <= 0.001) {
      touchDown(g);
      return;
    }
    if (f.radius > g.R * entryRadius + 0.01) {
      pullAway(g);
      return;
    }
  }
}
function approachView(g) {
  const f = g.flight;
  const fraction = clamp((entryRadius - f.radius / g.R) / (entryRadius - 1.21));
  const flare = clamp(1 - g.altitude / 26);
  const axes = levelAxes(f, g.n, flare * flare * (3 - 2 * flare));
  const view = surfaceView(g, axes, fraction);
  syncOrbitCamera(g);
  const details = Math.ceil(g.altitude) + " m above terrain · " + Math.round(f.speed) + " m/s";
  if ($("#details").textContent !== details) $("#details").textContent = details;
  return { fraction, view };
}

// Cross from terrain following to free atmospheric flight without moving
// the camera or resetting its tangent frame. E can stay held into space.
function startClimb(g, assisted = false) {
  if (!g.gliding || g.flight || sheet.open || passage) return;
  const { right, up, fwd } = surfaceView(g);
  const spin = planetTime(g.i),
    radius = g.R + g.terrain.height(g.n) + 1.75 + g.lift;
  g.altitude = g.lift;
  g.lift = g.glideBlend = g.dx = g.dz = 0;
  g.ceiling = glideHeight;
  g.gliding = false;
  g.flight = { right, up, fwd, spin, frame: planetFrame(g.i, spin), radius, speed: 0, cruise: 0, assisted };
  mode = select.value = "fly";
  trackBody(null);
  selectedWorld = g.i;
  vel = vec();
  flyStep = 0;
  transition = null;
  heldVerticalAxis = null;
  root.dataset.state = "approach";
  $(".marker").hidden = true;
  $("#phase").textContent = "Ascent";
  status.textContent = "Climbing above " + labels[g.i];
  wake();
}
