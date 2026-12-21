// Project course geometry in the very same tangent frame as the surface.
// This transparent pass also works with the software terrain renderer.
const air = $("#pathFX").getContext("2d");
let airDirty = false;
function clearAir() {
  if (!airDirty) return;
  air.setTransform(1, 0, 0, 1, 0, 0);
  air.clearRect(0, 0, air.canvas.width, air.canvas.height);
  airDirty = false;
}
function useAir() {
  clearAir();
  const ratio = min(1.75, D);
  const w = Math.round(W * ratio),
    h = Math.round(H * ratio);
  if (air.canvas.width !== w || air.canvas.height !== h) {
    air.canvas.width = w;
    air.canvas.height = h;
  }
  air.setTransform(ratio, 0, 0, ratio, 0, 0);
  airDirty = true;
}
function screenPosition(v, point) {
  const diff = sub(point, v.eye),
    z = dot(diff, v.fwd),
    f = H / (2 * v.tan * max(0.1, z));
  return { x: W * 0.5 + dot(diff, v.right) * f, y: H * 0.5 - dot(diff, v.up) * f, f, z };
}
function gatePoint(r, v, s, x, y) {
  const pos = trackFrame(s, x, ground.R);
  return screenPosition(v, gain(pos.n, ground.R + r.height(s) + y));
}
function chaseView(r) {
  const g = ground,
    s = r.distance - 26;
  const follow = clamp(1 - (0.22 * W) / H, 0.69, 0.97);
  Object.assign(g, trackFrame(s, r.x * follow, g.R));
  g.altitude = r.height(r.distance) + r.y * 0.88 + 12.3 - g.terrain.height(g.n) - 1.75;
  g.pitch = 0.238 - g.altitude * 0.011;
  const view = surfaceView(g, null, 1 + (reduced.matches ? 0 : r.boost * 0.52));
  return view;
}
function ringArc(c, rad, start, end, width, col) {
  c.beginPath();
  c.arc(0, 0, rad, start, end);
  c.lineWidth = width;
  c.strokeStyle = col;
  c.stroke();
}
function drawGate(r, gate, p, aligned, isCurrent) {
  const d = gate.at - r.distance;
  const f = gate.radius * p.f;
  if (p.z <= 1 || d > 224 || f < 2 || abs(p.x - W / 2) > W / 2 + f * 2) return;
  const c = air,
    rot = gate.k * 1.83 + (reduced.matches ? 0 : r.elapsed * 0.24);
  c.save();
  c.globalAlpha = clamp((225 - d) / 82) * (d < 0 ? clamp((9 + d) / 9) : 1) * (isCurrent ? 1 : 0.73);
  c.translate(p.x, p.y);
  const tint = aligned ? "#8bffea" : isCurrent ? "#ffe8a5" : "#bfebff";
  const flare = aligned ? [25, 255, 204] : isCurrent ? [255, 168, 37] : [79, 204, 255];
  const a = c.globalAlpha;
  const thickness = max(2, f * 0.055);
  // Back edge, segmented ceramic vanes and inset light rails.
  ringArc(c, f, 0, TAU, thickness * 2.05, "#101932ca");
  c.globalAlpha = a * 0.3;
  ringArc(c, f, 0, TAU, thickness * 3.7, color(flare, 0.67));
  c.globalAlpha = a;
  ringArc(c, f * 0.958, 0, TAU, max(1, thickness * 0.26), tint);
  ringArc(c, f * 1.05, 0, TAU, max(1, f * 0.012), "#fafbeaab");
  c.rotate(rot);
  const n = 8;
  for (let j = 0; j < n; j++) {
    c.rotate(TAU / n);
    ringArc(c, f, 0, 0.725, thickness, tint);
    c.beginPath();
    for (const [x, y] of [
      [1.005, -0.12],
      [1.045, -0.09],
      [1.125, -0.03],
      [1.044, 0.04],
      [1, 0.09],
      [0.97, 0.043],
      [0.97, -0.07],
    ])
      c.lineTo(f * x, f * y);
    c.closePath();
    c.fillStyle = j % 2 ? "#c1d1d3" : "#39435b";
    c.fill();
    c.strokeStyle = tint;
    c.lineWidth = max(0.5, f * 0.008);
    c.stroke();
    if (j % 2 === 0) {
      glow(c, f, 0, f * 0.54, flare, 0.59);
      circle(c, f, 0, max(1.4, f * 0.03), "#fff");
      if (isCurrent) {
        ringArc(c, f * 1.19, 0.079, 0.66, max(1, f * 0.012), tint);
        for (let k = 0; k < 5; k++)
          ringArc(c, f * 1.24, 0.15 + 0.09 * k, 0.17 + 0.09 * k, max(0.8, f * 0.03), tint);
      }
    }
  }
  c.rotate(-rot);
  if (isCurrent) {
    // An unbroken inner light is the perfect-hit radius.
    ringArc(c, f * 0.39, 0, TAU, max(1.1, f * 0.009), "#fff5cfbb");
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, f);
    grad.addColorStop(0, color(flare, 0.21));
    grad.addColorStop(0.42, color(flare, 0.02));
    grad.addColorStop(1, color(flare, 0.22));
    circle(c, 0, 0, f, grad);
  }
  const b = clamp(f * 0.16, 3, 10);
  glow(c, 0, 0, b * 3, flare, 0.86);
  c.rotate(PI / 4);
  c.fillStyle = "#fffde8";
  c.fillRect(-b * 0.5, -b * 0.5, b, b);
  c.restore();
}
function renderTrail(r, v) {
  const k = r.history.length;
  const first = max(0, k - 1),
    last = min(k + 4, r.gates.length);
  for (let i = first; i < last - 1; i++) {
    const ga = r.gates[i],
      gb = r.gates[i + 1];
    const a = gateCenter(ga, r.distance),
      b = gateCenter(gb, r.distance);
    for (let j = 1; j <= 11; j++) {
      const u = j / 12,
        s = ga.at + gateSpacing * u,
        left = s - r.distance;
      if (left < 3 || left > 168) continue;
      const ease = u * u * (3 - 2 * u),
        p = gatePoint(r, v, s, a.x + (b.x - a.x) * ease, a.y + (b.y - a.y) * ease);
      const size = clamp(0.34 * p.f, 1, 4.5);
      circle(air, p.x, p.y, size + 1, "#17244066");
      circle(air, p.x, p.y, size, color([255, 247, 197], clamp((175 - left) / 90) * 0.91));
    }
  }
  for (let j = last - 1; j >= first; j--) {
    const gate = r.gates[j],
      target = gateCenter(gate, r.distance);
    const p = gatePoint(r, v, gate.at, target.x, target.y);
    const q = gatePoint(r, v, gate.at, r.x, r.y);
    const centered = hypot(target.x - r.x, target.y - r.y) <= gate.radius;
    drawGate(r, gate, p, j === k && centered, j === k);
    if (j !== k) continue;
    // This projection shows precisely where a neutral stick would cross the gate.
    const c = air;
    const x = clamp(q.x, 14, W - 14),
      y = clamp(q.y, 14, H - 14);
    c.save();
    c.translate(x, y);
    if (!centered) {
      const d = hypot(p.x - x, p.y - y);
      c.rotate(Math.atan2(p.y - y, p.x - x));
      c.beginPath();
      c.moveTo(14, 0);
      c.lineTo(min(74, d * 0.73), 0);
      c.lineWidth = 1.5;
      c.strokeStyle = "#fffadca3";
      c.stroke();
      c.beginPath();
      c.moveTo(25, -5);
      c.lineTo(32, 0);
      c.lineTo(25, 5);
      c.lineWidth = 2;
      c.strokeStyle = "white";
      c.stroke();
    }
    ringArc(c, 10, 0, TAU, 3.5, "#01163288");
    ringArc(c, 10, 0, TAU, 1.8, centered ? "#7fffe4" : "white");
    circle(c, 0, 0, 2.2, "white");
    c.restore();
  }
  const burst = r.burst;
  if (burst && burst.grade && !reduced.matches) {
    const u = (r.elapsed - burst.time) / 0.64;
    if (u >= 1) return;
    const rand = seeded(700 + burst.gate.k);
    const col = burst.grade === 2 ? [255, 228, 143] : [143, 255, 235];
    const ship = gatePoint(r, v, r.distance, r.x, r.y);
    air.save();
    air.globalAlpha = (1 - u) ** 2;
    for (let j = 0; j < 52; j++) {
      const a = TAU * rand(),
        rad = H * (0.05 + (1 - (1 - u) ** 2) * (0.06 + 0.57 * rand()));
      const x = ship.x + rad * cos(a),
        y = ship.y + rad * sin(a) * 0.72;
      glow(air, x, y, 6 + rand() * 14, col, 0.7);
      circle(air, x, y, rand() * 2 + 1, "white");
    }
    air.restore();
  }
}
function courseFrame(r, dt) {
  const v = chaseView(r);
  drawGround(ground, v);
  useAir();
  renderTrail(r, v);
  const p = gatePoint(r, v, r.distance, r.x, r.y);
  paintShip({
    dt,
    time: sceneTime,
    bank: r.vx / 36,
    pitch: r.vy / 28,
    boost: r.boost > 0.35,
    speed: r.speed / 68,
    x: p.x / W,
    y: p.y / H,
    width: min(W * 0.33, H * 0.315),
    world: ground.i,
  });
}

// Short-range sonar. The sweep and the dotted route lie on the spherical
// terrain. A ray beyond the visible horizon ends at the limb.
function fireScan() {
  const g = ground;
  if (!g || g.flight || run || passage || sheet.open) return;
  const site = nextLandmark(g);
  if (site) aimAt(site);
  scanTime = sceneTime;
  g.ping = { n: g.n, north: g.north, origin: g.goal };
  if (sfxOn && inst.start()) {
    const time = inst.now();
    for (const [k, note] of [52, 59, 76].entries()) inst.tone(note, time + k * 0.105, 0.65 - k * 0.09);
  }
  if (!site) notify("All four landmarks recorded · " + labels[g.i]);
  wake();
}
$("#scanButton").onclick = fireScan;
function scanOverlay(g, view) {
  const e = sceneTime - scanTime;
  if (!g.ping || e > 6 || e < 0) return;
  useAir();
  const c = air;
  c.save();
  c.globalAlpha = clamp((6 - e) * 1.25);
  const axes = g.ping;
  const east = tangentEast(axes);
  function point(bearing, length, amount) {
    const n = plus(
      gain(axes.n, cos(length / g.R)),
      gain(plus(gain(east, sin(bearing)), gain(axes.north, cos(bearing))), sin(length / g.R)),
    );
    return screenPosition(view, gain(n, g.R + g.terrain.height(n) + amount));
  }
  if (e < 2 && !reduced.matches) {
    for (let i = 0; i < 3; i++) {
      const a = e - i * 0.13;
      if (a < 0) continue;
      const s = 1 + 80 * a;
      let go = false;
      c.beginPath();
      for (let j = 0; j <= 128; j++) {
        const p = point((TAU * j) / 128, s, 0.54);
        if (p.z < 1) {
          go = false;
          continue;
        }
        if (!go) c.moveTo(p.x, p.y);
        else c.lineTo(p.x, p.y);
        go = true;
      }
      c.strokeStyle = color([105, 255, 229], clamp(1 - a / 1.7) * 0.67);
      c.lineWidth = 2;
      c.stroke();
    }
  }
  if (axes.origin && g.goal === axes.origin) {
    const mark = axes.origin;
    const dist = arcDistance(g, mark);
    const route = course(g, mark);
    const east = tangentEast(g);
    const track = plus(gain(east, sin(route)), gain(g.north, cos(route)));
    const end = min(dist, 174, 18 + e * 100);
    for (let s = dist % 5; s < end; s += 5) {
      const n = plus(gain(g.n, cos(s / g.R)), gain(track, sin(s / g.R)));
      const p = screenPosition(
        view,
        gain(n, g.R + g.terrain.height(n) + 0.46 + 0.28 * sin(s * 0.27 - sceneTime * 3)),
      );
      if (p.z <= 2) continue;
      const size = clamp(p.f * 0.18, 2, 6);
      glow(c, p.x, p.y, size * 3.7, [40, 255, 205], 0.44);
      circle(c, p.x, p.y, size, "#c0fff2");
    }
    if (dist < 185) {
      const h = g.R + g.terrain.height(mark.n);
      const p = screenPosition(view, gain(mark.n, h + 1)),
        top = screenPosition(view, gain(mark.n, h + 24));
      if (p.z > 2 && top.z > 1) {
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(top.x, top.y);
        c.strokeStyle = "#86fff6b0";
        c.lineWidth = 3;
        c.stroke();
        glow(c, top.x, top.y, 30, [67, 251, 240], 0.88);
        spark(c, top.x, top.y, 18, light, 1);
      }
    }
  }
  c.restore();
}
let flightHeading = 0;
function freeShip(dt) {
  const g = ground;
  const space = !g && mode === "fly";
  const gliding = g?.gliding;
  const approaching = g?.flight;
  const heading = space ? -yaw : g?.yaw || 0;
  const delta = mod(heading - flightHeading + PI, TAU) - PI;
  flightHeading = heading;
  if (passage || !(space || gliding || approaching)) {
    if (g && !passage) listenToFlight(0, false, true);
    else silenceDrive();
    paintShip({ visible: false });
    return;
  }
  const steer = Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + stick.x;
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight") || hypot(stick.z, stick.x) > 0.95;
  const speed = gliding ? hypot(g.dx, g.dz) / 42 : approaching ? approaching.speed / 80 : len(vel) / 12;
  listenToFlight(speed, boost && speed > 0.1, false);
  const lifting = Number(keys.has("KeyE")) - Number(keys.has("KeyQ"));
  paintShip({
    dt,
    time: sceneTime,
    speed,
    boost: boost && speed > 0.1,
    bank: steer * 0.85 + (abs(delta) < 0.18 ? (delta / max(0.018, dt)) * 0.38 : 0),
    pitch: lifting * 0.8,
    world: g?.i ?? -1,
    y: gliding ? 0.643 : approaching ? 0.666 : 0.65,
    width: min(W * 0.37, H * 0.31),
    opacity: approaching ? clamp(g.altitude / 14) : gliding ? clamp(g.glideBlend * 2) : 1,
  });
}
