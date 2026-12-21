// Equirectangular chart with the landing site at 0° longitude, 0° latitude.
function chartPoint(n) {
  return [0.5 + Math.atan2(n[0], n[1]) / TAU, 0.5 + Math.asin(clamp(n[2], -1, 1)) / PI];
}
function chartNormal(u, v) {
  const lon = (u - 0.5) * TAU,
    lat = (0.5 - v) * PI;
  return [sin(lon) * cos(lat), cos(lon) * cos(lat), -sin(lat)];
}
function aimAt(site) {
  if (!ground || passage) return;
  ground.goal = site;
  ground.yaw = course(ground, site);
  ground.pitch = 0;
  ground.dx = ground.dz = 0;
  if (sheet.open) sheet.close();
  canvas.focus({ preventScroll: true });
  wake();
}
function reliefMap(g) {
  const w = 576,
    h = w / 2,
    ctx = surface(w, h);
  const samples = new Float32Array(w * h),
    image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      samples[x + y * w] = g.terrain.height(chartNormal((x + 0.5) / w, (y + 0.5) / h));
    }
  const scale = w / (TAU * g.R);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const idx = x + w * y,
        height = samples[idx];
      const dx = samples[mod(x - 1, w) + w * y] - samples[mod(x + 1, w) + w * y];
      const dy = samples[x + w * max(0, y - 1)] - samples[x + w * min(h - 1, y + 1)];
      const shade = clamp(0.29 + 0.012 * height + (dx + dy) * 0.38 * scale, 0.13, 0.96);
      for (let c = 0; c < 3; c++) image.data[4 * idx + c] = [3, 10, 23][c] + palette[g.i][c] * shade;
      image.data[4 * idx + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = "#e4faff32";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let x = w / 12; x < w; x += w / 12) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = h / 6; y < h; y += h / 6) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  return ctx.canvas;
}
function drawAtlas(g) {
  const chart = $("#chart"),
    ctx = chart.getContext("2d"),
    w = chart.width,
    h = chart.height;
  if (!g.map) g.map = reliefMap(g);
  ctx.drawImage(g.map, 0, 0, w, h);
  const xy = (n) => {
    const [u, v] = chartPoint(n);
    return [u * w, v * h];
  };
  const [px, py] = xy(g.n);
  g.pins = [];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 23px system-ui";
  ctx.lineWidth = 3;
  const [hx, hy] = xy(g.home.n);
  if (hypot(px - hx, py - hy) > 27) {
    ctx.strokeStyle = "#fff";
    ctx.strokeRect(clamp(hx, 10, w - 10) - 7, clamp(hy, 10, h - 10) - 7, 14, 14);
  }
  const targets = [...g.scenery.sites];
  if (g.goal && g.goal !== g.home && !targets.includes(g.goal)) targets.push(g.goal);
  targets.forEach((site, j) => {
    const [x, y] = xy(site.n);
    // Keep number labels clear of the player, the landing pad and each other.
    let a = clamp(x, 22, w - 22),
      b = clamp(y, 22, h - 22);
    const occupied = [[px, py], [hx, hy], ...g.pins.map((p) => [p.a, p.b])];
    for (let k = 0; k < 32 && occupied.some(([u, v]) => hypot(a - u, b - v) < 44); k++) {
      const r = 37 + floor(k / 8) * 16;
      a = clamp(x + r * sin(k * 2.4), 22, w - 22);
      b = clamp(y - r * cos(k * 2.4), 22, h - 22);
    }
    g.pins.push({ a, b, site });
    const active = g.goal === site,
      tint = active ? "#ffeeae" : "#b4ffec";
    ctx.strokeStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
    circle(ctx, x, y, 4, tint);
    circle(ctx, a, b, 19, tint);
    if (!active) circle(ctx, a, b, 16, "#0a1424");
    ctx.fillStyle = active ? "#0a1424" : tint;
    ctx.fillText(j < 4 ? String(j + 1) : "×", a, b + 1);
  });
  // Geographic north only affects this flattened map, never the walking frame.
  const lon = Math.atan2(g.n[0], g.n[1]),
    east = [cos(lon), -sin(lon), 0];
  const forward = plus(gain(g.north, cos(g.yaw)), gain(tangentEast(g), sin(g.yaw)));
  const heading = Math.atan2(
    dot(forward, east),
    dot(forward, [sin(lon) * g.n[2], cos(lon) * g.n[2], -hypot(g.n[0], g.n[1])]),
  );
  ctx.save();
  ctx.translate(clamp(px, 19, w - 19), clamp(py, 19, h - 19));
  ctx.rotate(heading);
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(14, 15);
  ctx.lineTo(0, 9);
  ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#0a1424";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
function openAtlas() {
  if (!ground || passage || sheet.open) return;
  prepareSheet();
  const g = ground;
  g.dx = g.dz = 0;
  $("#guide").hidden = $("#records").hidden = true;
  $("#atlas").hidden = false;
  sheet.classList.add("mapping");
  $("#sheetTitle").textContent = labels[g.i] + " · Planet map";
  $("#expanse").textContent =
    ((TAU * g.R) / 1000).toFixed(2) + " km around · " + foundHere(g.i) + " / 4 landmarks";
  drawAtlas(g);
  const list = $("#routes");
  list.replaceChildren();
  const targets = [...g.scenery.sites, g.home];
  if (g.goal && !targets.includes(g.goal)) targets.push(g.goal);
  targets.forEach((site, j) => {
    const button = document.createElement("button"),
      code = document.createElement("span"),
      range = document.createElement("small");
    code.textContent = j < 4 ? String(j + 1) : site === g.home ? "□" : "×";
    range.textContent = Math.round(arcDistance(g, site)) + " m";
    const found = j < 4 && discovered.has(siteId(g.i, j));
    button.append(code, document.createTextNode(site.name + (found ? " ✓" : "")), range);
    if (site === g.goal) button.setAttribute("aria-current", "true");
    button.addEventListener("click", () => aimAt(site));
    list.append(button);
  });
  sheet.showModal();
  sheet.scrollTop = 0;
}
$("#chart").addEventListener("click", (ev) => {
  if (!ground) return;
  const chart = ev.currentTarget,
    box = chart.getBoundingClientRect();
  const u = clamp((ev.clientX - box.left) / box.width),
    v = clamp((ev.clientY - box.top) / box.height);
  const pin = ground.pins.find((p) => hypot(u * chart.width - p.a, v * chart.height - p.b) < 23);
  aimAt(pin?.site || { name: "Map pin", n: chartNormal(u, v) });
});
$("#mapButton").addEventListener("click", openAtlas);
$("#glide").addEventListener("click", toggleGlide);
