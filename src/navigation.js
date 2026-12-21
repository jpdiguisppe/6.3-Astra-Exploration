const select = $("select"),
  tooltip = $(".hover"),
  pointerMap = new Map(),
  keys = new Set();
const initialYaw = 4.04;
// Carry a held vertical input across the atmosphere in orbital coordinates.
// A fresh press always uses the current flight mode's own notion of up.
let heldVerticalAxis = null,
  orbitalRoll = 0;
let mode = "system",
  yaw = initialYaw,
  pitch = 0.56,
  distance = 34,
  goal = 34,
  offset = 0,
  vel = vec(),
  flyStep = 0;
let transition = null,
  pinch = 0,
  ready = false,
  cameraChanged = false;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function homeView() {
  const pitch = clamp(0.56 + (0.66 - H / W) * 0.23 + max(0, H / W - 0.7) * 0.82, 0.54, 0.89);
  const spacing = 18.55 * cos(pitch);
  const distance = max(34.6, sqrt(spacing * spacing + ((cam.zoom * 18.55) / (W * 0.422)) ** 2));
  return { yaw: initialYaw, pitch, distance, offset: -min(4.04, 146 / distance) };
}
function setAxes() {
  cam.right = [cos(yaw), 0, -sin(yaw)];
  cam.up = [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)];
  cam.fwd = [-sin(yaw) * cos(pitch), -sin(pitch), -cos(yaw) * cos(pitch)];
  if (orbitalRoll) {
    const { right, up } = cam;
    cam.right = plus(gain(right, cos(orbitalRoll)), gain(up, sin(orbitalRoll)));
    cam.up = sub(gain(up, cos(orbitalRoll)), gain(right, sin(orbitalRoll)));
  }
}
function snap() {
  orbitalRoll = 0;
  trackBody(null);
  const h = homeView();
  yaw = h.yaw;
  pitch = h.pitch;
  distance = goal = h.distance;
  offset = h.offset;
  mode = "system";
  select.value = mode;
  transition = null;
  cameraChanged = false;
  vel = vec();
  flyStep = 0;
  setAxes();
  cam.eye = plus(gain(cam.fwd, -distance), gain(cam.up, offset));
}
function target() {
  return mode === "system" || mode === "fly" ? sunBody : objects[Number(mode) + 1];
}
function visit(which, instant = false) {
  if (ground || passage) return;
  orbitalRoll = 0;
  trackBody(null);
  if (Number(which) >= 0) selectedWorld = Number(which);
  dismissMenus();
  hover = -2;
  tooltip.hidden = true;
  keys.clear();
  heldVerticalAxis = null;
  vel = vec();
  flyStep = 0;
  select.value = mode = String(which);
  cameraChanged = mode !== "system";
  if (mode === "fly") {
    transition = null;
    status.textContent = "Free flight";
    wake();
    return;
  }
  const p = target();
  let end = homeView();
  if (mode !== "system") {
    const sunYaw = p.i < 0 ? yaw : Math.atan2(-p.pos[0], -p.pos[2]);
    const nearby = sunYaw + mod(yaw - sunYaw + PI, TAU) - PI;
    const side = nearby >= sunYaw ? 1 : -1;
    const angle = p.i === 4 ? 0.76 : 1.04;
    const framing = p.i === 4 ? max(4.45, (5.23 * H) / W) : max(3.61, (3.28 * H) / W);
    end = {
      yaw: p.i < 0 ? yaw : sunYaw + side * angle,
      pitch: p.i === 4 ? 0.48 : 0.24,
      distance: framing * p.r,
      offset: 0,
    };
  }
  const oldPivot = plus(plus(cam.eye, gain(cam.fwd, distance)), gain(cam.up, -offset));
  end.yaw = yaw + mod(end.yaw - yaw + PI, TAU) - PI;
  const start = performance.now() / 1000;
  transition = {
    from: oldPivot,
    yaw,
    pitch,
    offset,
    distance,
    start,
    end,
    duration: instant || reduced.matches ? 0 : clamp(0.58 + 0.018 * len(sub(cam.eye, p.pos)), 0.71, 1.38),
  };
  goal = end.distance;
  status.textContent = select.selectedOptions[0].textContent;
  wake();
}
function free() {
  if (mode === "fly") return;
  if (!transition) trackBody(target());
  transition = null;
  mode = select.value = "fly";
  cameraChanged = true;
  tooltip.hidden = true;
  hover = -2;
  status.textContent = "Free flight";
}
function focusClearance() {
  let closest = Infinity;
  for (const p of objects) closest = min(closest, len(sub(cam.eye, p.pos)) - p.r);
  return max(0.01, closest);
}
function pilot(t, dt) {
  if (orbitalRoll) {
    orbitalRoll *= Math.exp(-dt * 2.5);
    if (abs(orbitalRoll) < 0.001 || reduced.matches) orbitalRoll = 0;
  }
  if (transition) {
    const a = transition,
      b = a.end,
      u = a.duration ? clamp((t - a.start) / a.duration) : 1;
    const k = u * u * u * (10 + u * (6 * u - 15)),
      lerp = (x, y) => x + (y - x) * k;
    yaw = lerp(a.yaw, b.yaw);
    pitch = lerp(a.pitch, b.pitch);
    offset = lerp(a.offset, b.offset);
    distance = lerp(a.distance, b.distance);
    setAxes();
    const center = mix(a.from, target().pos, k);
    center[1] += min(len(sub(a.from, target().pos)) * 0.16, 4.8) * 4 * k * (1 - k);
    cam.eye = plus(plus(center, gain(cam.fwd, -distance)), gain(cam.up, offset));
    if (u >= 1) {
      transition = null;
      if (keys.has("KeyW") && !passage) free();
    }
  } else {
    setAxes();
    if (mode === "fly") {
      followBody();
      const start = cam.eye;
      const key = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
      const input = plus(
        plus(gain(cam.fwd, key("KeyW", "KeyS")), gain(cam.right, key("KeyD", "KeyA"))),
        gain(heldVerticalAxis || [0, 1, 0], key("KeyE", "KeyQ")),
      );
      const closest = focusClearance(),
        speed =
          clamp(closest * 1.28 + 1.2, 1.05, 13) *
          (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 2.75 : 1);
      const aim = gain(unit(input), speed);
      vel = mix(vel, aim, 1 - Math.exp(-dt * 13));
      const step = flyStep * (1 - Math.exp(-dt * 14));
      cam.eye = plus(cam.eye, plus(gain(vel, dt), gain(cam.fwd, step)));
      flyStep -= step;
      if (!sheet.open && !passage && (len(input) > 0 || abs(step) > 0.00001 || len(vel) > 0.1)) {
        const hit = intercept(start, cam.eye, bodies);
        if (hit) {
          beginApproach(hit, len(input) === 0 && step > 0 ? 1 : 0);
          return;
        }
      }
      const d = len(cam.eye);
      if (d > 93) cam.eye = gain(cam.eye, 93 / d);
    } else {
      const previous = distance;
      distance += (goal - distance) * (1 - Math.exp(-16 * dt));
      if (abs(distance - goal) < 0.0004) distance = goal;
      if (cameraChanged) offset *= Math.exp(-dt * 8.5);
      const center = target().pos;
      cam.eye = plus(plus(center, gain(cam.fwd, -distance)), gain(cam.up, offset));
      const p = target();
      if (!passage && !sheet.open && p.i >= 0 && distance < previous && distance <= entryRadius * p.r) {
        beginApproach({ p, offset: gain(cam.fwd, -min(previous, entryRadius * p.r)) }, 1);
        return;
      }
    }
  }
  for (const p of objects) {
    const diff = sub(cam.eye, p.pos),
      floor = p.r * 1.084 + 0.045;
    if (len(diff) < floor) {
      const v = len(diff) < 0.001 ? cam.up : unit(diff);
      cam.eye = plus(p.pos, gain(v, floor));
      if (mode === "fly" && dot(vel, v) < 0) vel = sub(vel, gain(v, dot(vel, v)));
    }
  }
}
function zoomBy(change) {
  if (ground?.flight) {
    if (abs(change) > 0.001) ground.flight.cruise = change < 0 ? 1 : -1;
    return;
  }
  // Keep the selected planet centred if zoom arrives during a camera move.
  if (transition && target().i < 0) free();
  hover = -2;
  cameraChanged = true;
  if (mode === "fly") {
    const span = clamp(focusClearance() * 0.7 + 1, 0.56, 22);
    flyStep = clamp(flyStep - change * span, -32, 32);
  } else {
    goal = clamp(goal * Math.exp(change), target().r * 1.12 + 0.06, max(81, homeView().distance * 1.12));
  }
  wake();
}
function coords(ev) {
  const rect = canvas.getBoundingClientRect();
  return [((ev.clientX - rect.left) * W) / rect.width, ((ev.clientY - rect.top) * H) / rect.height];
}
function nearest(x, y) {
  let choice = null,
    dist = Infinity,
    best = Infinity;
  const v = unit(
    plus(cam.fwd, plus(gain(cam.right, (x - W * 0.5) / cam.zoom), gain(cam.up, (H * 0.5 - y) / cam.zoom))),
  );
  for (const p of objects) {
    const [cx, cy, z] = project(p.pos);
    if (z <= 0) continue;
    const a = sub(p.pos, cam.eye),
      k = dot(a, v);
    const q = dot(a, a) - k * k,
      miss = hypot(x - cx, y - cy);
    if (k > 0 && q < p.r * p.r) {
      const t = k - sqrt(max(0, p.r * p.r - q));
      if (t < dist) {
        dist = t;
        choice = p;
      }
    } else if (dist === Infinity && miss < best && miss < max((p.r * cam.zoom) / z + 5, 18)) {
      best = miss;
      choice = p;
    }
  }
  return choice;
}
function findAngle(x, y, p) {
  const v = plus(
    cam.fwd,
    plus(gain(cam.right, (x - W / 2) / cam.zoom), gain(cam.up, (H / 2 - y) / cam.zoom)),
  );
  const depth = -cam.eye[1] / v[1];
  if (depth > 0 && abs(v[1]) > 0.12 && abs(cam.eye[1]) > 1) {
    const at = plus(cam.eye, gain(v, depth));
    return Math.atan2(at[2], at[0]);
  }
  let best = Infinity,
    angle = p.angle;
  for (let i = 0; i < 288; i++) {
    const t = (i * TAU) / 288,
      [a, b, z] = project([p.d * cos(t), 0, p.d * sin(t)]);
    const diff = hypot(a - x, b - y);
    if (z > 0.02 && diff < best) {
      best = diff;
      angle = t;
    }
  }
  return angle;
}
function audition(p) {
  if (!inst.start()) {
    gestureError();
    return;
  }
  inst.audition(p.i);
  flash(p, p.pos, performance.now() / 1000);
  status.textContent = names[p.i] + ", every " + p.period + " beats";
  wake();
}
function pinchLength() {
  const [a, b] = [...pointerMap.values()];
  return max(1, hypot(a[0] - b[0], a[1] - b[1]));
}
canvas.addEventListener("pointerdown", (ev) => {
  if (ev.button !== 0 || document.pointerLockElement) return;
  if (passage || sheet.open) return;
  const [x, y] = coords(ev);
  ev.preventDefault();
  dismissMenus();
  canvas.focus({ preventScroll: true });
  canvas.setPointerCapture(ev.pointerId);
  pointerMap.set(ev.pointerId, [x, y]);
  focusedWorld = -1;
  hover = -2;
  if (pointerMap.size >= 2) {
    if (!ground || ground.flight) {
      pinch = pinchLength();
      drag = null;
      wake();
    }
    return;
  }
  const hit = ground ? null : nearest(x, y);
  const edit = hit && hit.i >= 0 && mode === "system" && !transition ? hit : null;
  drag = { hit, p: edit, x, y, lastX: x, lastY: y, pointer: ev.pointerId, moved: false };
  canvas.style.cursor = "grabbing";
  wake();
});
canvas.addEventListener("pointermove", (ev) => {
  if (document.pointerLockElement === canvas && !sheet.open && !passage) {
    if (ground) turnGround(ev.movementX, ev.movementY);
    else {
      free();
      yaw -= ev.movementX * 0.0023;
      pitch = clamp(pitch + ev.movementY * 0.0023, -1.55, 1.55);
      wake();
    }
    return;
  }
  const [x, y] = coords(ev);
  if (pointerMap.has(ev.pointerId)) pointerMap.set(ev.pointerId, [x, y]);
  if (passage) return;
  if (ground && (!ground.flight || pointerMap.size < 2)) {
    if (drag?.pointer === ev.pointerId) {
      turnGround(x - drag.lastX, y - drag.lastY);
      drag.lastX = x;
      drag.lastY = y;
      drag.moved = true;
    }
    return;
  }
  if (pointerMap.size > 1) {
    const next = pinchLength();
    zoomBy(Math.log(pinch / next));
    pinch = next;
    return;
  }
  if (!drag) {
    if (ev.pointerType !== "touch") {
      hover = nearest(x, y)?.i ?? -2;
      canvas.style.cursor = hover !== -2 ? "crosshair" : "grab";
      wake();
    }
    return;
  }
  if (drag.pointer !== ev.pointerId) return;
  if (!drag.moved && hypot(x - drag.x, y - drag.y) < 4) return;
  if (!drag.moved && drag.p) audition(drag.p);
  drag.moved = true;
  if (drag.p) {
    drag.p.angle = findAngle(x, y, drag.p);
  } else {
    if (transition) free();
    cameraChanged = true;
    const speed = (mode === "fly" ? 1.65 : 3.33) / min(W, H);
    yaw -= (x - drag.lastX) * speed;
    pitch = clamp(pitch + (y - drag.lastY) * speed, -1.553, 1.553);
  }
  drag.lastX = x;
  drag.lastY = y;
  wake();
});
function release(ev) {
  pointerMap.delete(ev.pointerId);
  if (!pointerMap.size) canvas.style.cursor = "grab";
  if (!drag || ev.pointerId !== drag.pointer) return;
  const { p, hit, moved } = drag;
  drag = null;
  hover = -2;
  if (ev.type === "pointerup") {
    if (moved && p) {
      const shift = current() - (p.angle * p.period) / TAU;
      p.hit = mod(Math.round(shift * 4) / 4, p.period);
      p.last = -100;
      save();
      status.textContent = names[p.i] + " shifted to beat " + p.hit + " of " + p.period;
    } else if (!moved && hit) {
      if (hit.i >= 0 && (sfxOn || playing)) audition(hit);
      if (mode !== String(hit.i)) visit(hit.i);
    }
  }
  wake();
}
for (const event of ["pointerup", "lostpointercapture", "pointercancel"])
  canvas.addEventListener(event, release);
canvas.addEventListener("pointerleave", () => {
  hover = -2;
  wake();
});
canvas.addEventListener(
  "wheel",
  (ev) => {
    ev.preventDefault();
    if ((ground && !ground.flight) || passage) return;
    const amount = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? H : 1);
    zoomBy(clamp(amount * (ev.ctrlKey ? 0.009 : 0.00185), -0.45, 0.45));
  },
  { passive: false },
);
select.addEventListener("change", () => visit(select.value));
$("[data-act=home]").addEventListener("click", () => visit("system"));
const flightKeys = ["KeyW", "KeyS", "KeyA", "KeyD", "KeyE", "KeyQ"];
function releaseKeys() {
  keys.clear();
  heldVerticalAxis = null;
  vel = vec();
  flyStep = 0;
  releaseStick();
}
window.addEventListener("blur", releaseKeys);
window.addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (typeof flightKeysDown === "function" && flightKeysDown(ev)) return;
  if (sheet.open) {
    const activeSheet =
      (ev.code === "KeyP" && !$("#atlas").hidden) ||
      (ev.code === "KeyJ" && !$("#records").hidden) ||
      (ev.code === "Slash" && !$("#guide").hidden);
    if (activeSheet && !ev.repeat) sheet.close();
    return;
  }
  if (ev.code === "Escape") {
    dismissMenus();
    return;
  }
  if (ev.code === "KeyM") {
    ev.preventDefault();
    if (!ev.repeat) play.click();
    return;
  }
  if (ev.code === "Slash" || ev.code === "KeyJ") {
    ev.preventDefault();
    if (!ev.repeat) openSheet(ev.code === "KeyJ");
    return;
  }
  if (passage) return;
  if (ev.code === "KeyL") {
    ev.preventDefault();
    if (!ev.repeat) changeAltitude();
    return;
  }
  if (ground) {
    if (ground.flight) {
      if (flightKeys.includes(ev.code) || ev.code.startsWith("Arrow") || ev.code.startsWith("Shift")) {
        ev.preventDefault();
        keys.add(ev.code);
      }
      return;
    }
    if (["KeyG", "KeyP", "KeyH"].includes(ev.code)) {
      ev.preventDefault();
      if (ev.repeat) return;
      if (ev.code === "KeyG") toggleGlide();
      if (ev.code === "KeyP") openAtlas();
      if (ev.code === "KeyH") aimAt(ground.home);
      return;
    }
    if (ev.code === "Space") {
      ev.preventDefault();
      if (!ev.repeat) jump();
      return;
    }
    if (flightKeys.includes(ev.code) || ev.code.startsWith("Arrow") || ev.code.startsWith("Shift")) {
      if (ev.repeat && !keys.has(ev.code)) return;
      keys.add(ev.code);
      ev.preventDefault();
      wake();
    }
    return;
  }
  if (ev.code === "KeyH" || (ev.code === "Home" && ev.target !== tempo && ev.target !== select)) {
    if (!ev.repeat) visit("system");
    ev.preventDefault();
    return;
  }
  if (ev.code === "Space" && !ev.target.closest?.("button,select")) {
    ev.preventDefault();
    if (!ev.repeat) play.click();
    return;
  }
  if (ev.code === "ShiftLeft" || ev.code === "ShiftRight") keys.add(ev.code);
  if (flightKeys.includes(ev.code)) {
    ev.preventDefault();
    keys.add(ev.code);
    if (!(transition && ev.code === "KeyW" && target().i >= 0)) free();
    wake();
    return;
  }
  if (ev.target === select || ev.target === tempo) return;
  if (ev.code === "ArrowUp" || ev.code === "ArrowDown") {
    ev.preventDefault();
    zoomBy(ev.code === "ArrowUp" ? -0.145 : 0.145);
  } else if ((ev.code === "ArrowLeft" || ev.code === "ArrowRight") && focusedWorld < 0) {
    ev.preventDefault();
    if (transition) free();
    cameraChanged = true;
    yaw += ev.code === "ArrowLeft" ? 0.11 : -0.11;
    wake();
  } else if (/^Digit[1-6]$/.test(ev.code) && !ev.repeat) visit(Number(ev.code.slice(-1)) - 1);
});
window.addEventListener("keyup", (ev) => {
  keys.delete(ev.code);
  if (!keys.has("KeyQ") && !keys.has("KeyE")) heldVerticalAxis = null;
});
