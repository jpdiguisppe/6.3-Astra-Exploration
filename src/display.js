let stopEffects = 0;
function flash(p, origin, t) {
  p.pulse = t;
  p.origin = origin.slice();
  sunBody.pulse = t;
  stopEffects = t + 1.45;
}
function hint() {
  let id = focusedWorld >= 0 ? focusedWorld : drag?.moved && drag.p ? drag.p.i : hover;
  if (id === -2 || transition || (drag && !drag.p) || (mode === String(id) && focusedWorld < 0)) {
    tooltip.hidden = true;
    return;
  }
  const p = objects[id + 1],
    [x, y, z] = project(p.pos);
  if (z <= 0 || x < 0 || x > W || y < 0 || y > H) {
    tooltip.hidden = true;
    return;
  }
  const s = id === -1 ? "Sun" : labels[id] + " · " + names[id] + " · " + p.period + " beats";
  if (tooltip.textContent !== s) tooltip.textContent = s;
  tooltip.hidden = false;
  const r = (cam.zoom * p.r) / z;
  tooltip.style.left = clamp(x - tooltip.offsetWidth / 2, 7, W - tooltip.offsetWidth - 7) + "px";
  tooltip.style.top = clamp(y > r + 43 ? y - r - 34 : y + r + 7, 7, H - 36) + "px";
}
function ticker(ms) {
  raf = 0;
  if (!ready || stalled || document.hidden) return;
  const t = ms / 1000,
    dt = clamp(t - prevTime, 0.001, 0.05);
  prevTime = t;
  sceneTime += dt;
  if (playing) beat = current();
  while (events.length && events[0].time <= inst.now()) {
    const { p } = events.shift();
    if (drag?.p !== p) flash(p, [p.d, 0, 0], t);
  }
  updateBodies();
  for (const p of objects) p.energy = Math.exp(-5 * max(0, t - p.pulse));
  if (finale) {
    renderRecital(t);
    return;
  }
  if (isTitle || run) {
    if (isTitle) titleFrame(t, dt);
    else tickFlight(t, dt);
    if (isTitle ? !reduced.matches : run && (run.phase === "ready" || run.phase === "flying")) wake();
    return;
  }
  clearAir();
  if (passage) advancePassage(t);
  if (!ground) pilot(t, dt);
  if (ground) {
    try {
      if (ground.flight) flyApproach(ground, dt);
      else walkSurface(dt);
      if (ground) renderSurface(t);
      else renderer.render(t);
      freeShip(dt);
    } catch (e) {
      console.error(e);
      if (ground) leaveGround();
      passage = null;
      snap();
      restoreOrbitUI();
      notify("Surface rendering failed. Try another browser or enable hardware acceleration.");
    }
    wake();
    return;
  }
  renderer.render(t);
  freeShip(dt);
  hint();
  updateInstruments();
  const moving =
    mode === "fly"
      ? keys.size || len(vel) > 0.004 || abs(flyStep) > 0.0002
      : abs(distance - goal) > 0.0001 || (cameraChanged && abs(offset) > 0.001);
  if (
    (mode === "fly" && !reduced.matches) ||
    playing ||
    drag ||
    transition ||
    passage ||
    moving ||
    t < stopEffects
  )
    wake();
}
function resize() {
  const width = canvas.clientWidth,
    height = canvas.clientHeight;
  if (!width || !height) return;
  W = width;
  H = height;
  D = clamp(devicePixelRatio || 1, 1, min(2, sqrt(2110000 / (W * H))));
  canvas.width = Math.round(W * D);
  canvas.height = Math.round(H * D);
  cam.zoom = H * 0.988;
  if (!ready || (mode === "system" && !cameraChanged && !transition)) snap();
  wake();
}
function repaint() {
  const id = ++generation;
  renderer.load(-2, skyMap(2048));
  for (const p of objects) {
    const image = planetMap(p.i, 256);
    renderer.load(p.i, image);
    if (p.i >= 0) makeThumbnail(p.i, image);
  }
  $("#loading").hidden = true;
  ready = true;
  wake();
  const queue = [4, 5, -1, 3, 2, 1, 0];
  const expand = () => {
    if (generation !== id || !queue.length || stalled) return;
    const priority = queue.indexOf(isTitle ? movements[courseIndex].world : target().i),
      index = queue.splice(priority < 0 ? 0 : priority, 1)[0];
    renderer.load(index, planetMap(index, gl ? 1024 : 512));
    wake();
    setTimeout(expand, 120);
  };
  setTimeout(expand, 185);
}
canvas.addEventListener("webglcontextlost", (ev) => {
  ev.preventDefault();
  if (run) pauseRun();
  stalled = true;
  finishJourney(false);
  if (playing) stop();
});
canvas.addEventListener("webglcontextrestored", () => {
  if (ground?.flight) endApproach(ground);
  ground = null;
  passage = null;
  if (run) showTitle();
  restoreOrbitUI();
  snap();
  renderer = createGPU(gl);
  stalled = false;
  resize();
  repaint();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    silenceDrive();
    if (finale) endFinale();
    pauseRun();
    releaseKeys();
    finishJourney(false);
    if (playing) stop();
  } else wake();
});
new ResizeObserver(resize).observe(canvas);
resize();
updateBodies();
repaint();
