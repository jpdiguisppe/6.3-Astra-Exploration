// A small ray/sphere renderer for devices without a WebGL 2 context.
function createFallback(canvas) {
  const c = canvas.getContext("2d", { alpha: false }),
    maps = {},
    size = 480;
  const sky = surface(size),
    tile = surface(size),
    img = tile.createImageData(size, size),
    data = img.data;
  const rng = seeded(8003),
    stars = Array.from({ length: 1060 }, () => {
      const a = TAU * rng(),
        y = 2 * rng() - 1,
        r = sqrt(1 - y * y);
      return [cos(a) * r, y, sin(a) * r, 0.26 + pow(rng(), 5) * 0.98];
    });
  let stamp = "";
  function load(i, el) {
    const w = min(el.width, i === -2 ? 2048 : 1024),
      h = w / 2,
      s = surface(w, h);
    s.drawImage(el, 0, 0, w, h);
    maps[i] = { w, h, pix: s.getImageData(0, 0, w, h).data };
    stamp = "";
  }
  function sampleAt(m, x, y, z, spin) {
    const u = mod(0.5 + Math.atan2(x, -z) / TAU + spin);
    const v = clamp(0.5 - Math.asin(clamp(y, -1, 1)) / PI, 0, 0.999999);
    return 4 * (floor(u * m.w) + floor(v * m.h) * m.w);
  }
  function raster(p, t) {
    const { eye, right: a, up: b, fwd: f, zoom: F } = cam,
      idx = p ? p.i : -2,
      m = maps[idx];
    const solar = idx === -1,
      ring = idx === 4,
      frame = idx >= 0 ? planetFrame(idx, planetTime(idx)) : null,
      tint = idx < 0 ? fire : palette[idx];
    let x0 = 0,
      x1 = W,
      y0 = 0,
      y1 = H,
      r = 1,
      X,
      Y,
      Z,
      L,
      M,
      N,
      k,
      plane,
      pulse = 0;
    if (p) {
      const [cx, cy, depth] = project(p.pos),
        bound = p.r * (ring ? 2.08 : 1);
      if (depth <= -bound) return;
      if (depth > bound) {
        const e = bound / (depth - bound),
          ex = 1 + e * (F + abs(cx - W / 2)),
          ey = 1 + e * (F + abs(cy - H / 2));
        x0 = max(0, floor(cx - ex));
        x1 = min(W, Math.ceil(cx + ex));
        y0 = max(0, floor(cy - ey));
        y1 = min(H, Math.ceil(cy + ey));
      }
      pulse = Math.exp(-4.8 * max(0, t - (p.pulse ?? -100)));
      if (depth > 0.01) {
        const radius = (F * p.r) / depth;
        if (radius < 2 * W)
          glow(
            c,
            cx,
            cy,
            radius * (solar ? 6 : 2.4 + pulse),
            solar ? orange : tint,
            solar ? 0.78 : 0.32 + 0.52 * pulse,
          );
        if (solar && radius < W) glow(c, cx, cy, 2.6 * radius, fire, 0.89);
      }
      r = p.r;
      X = p.pos[0] - eye[0];
      Y = p.pos[1] - eye[1];
      Z = p.pos[2] - eye[2];
      k = X * X + Y * Y + Z * Z - r * r;
      const dist = hypot(...p.pos) || 1;
      L = -p.pos[0] / dist;
      M = -p.pos[1] / dist;
      N = -p.pos[2] / dist;
      if (ring) plane = frame.axis[0] * X + frame.axis[1] * Y + frame.axis[2] * Z;
    }
    if (x1 <= x0 || y1 <= y0) return;
    const s = min(size / max(x1 - x0, y1 - y0), p ? max(1.6, D) : 1);
    const w = max(1, Math.round((x1 - x0) * s)),
      h = max(1, Math.round((y1 - y0) * s));
    const sx = (x1 - x0) / w / F,
      sy = (y1 - y0) / h / F;
    const key = [...a, ...b, F, W, H].join(",");
    if (!p && stamp === key) {
      c.drawImage(sky.canvas, 0, 0, w, h, 0, 0, W, H);
      return;
    }
    for (let j = 0; j < h; j++) {
      const v = (H / 2 - y0) / F - (j + 0.5) * sy;
      let off = 4 * size * j;
      for (let i = 0; i < w; i++, off += 4) {
        const u = (x0 - W / 2) / F + (i + 0.5) * sx;
        const x = f[0] + u * a[0] + v * b[0],
          y = f[1] + u * a[1] + v * b[1],
          z = f[2] + u * a[2] + v * b[2];
        const len = 1 + u * u + v * v;
        if (!p) {
          const at = sampleAt(m, x, y / sqrt(len), z, 0);
          data[off] = m.pix[at];
          data[off + 1] = m.pix[at + 1];
          data[off + 2] = m.pix[at + 2];
          data[off + 3] = 255;
          continue;
        }
        data[off + 3] = 0;
        const q = x * X + y * Y + z * Z,
          det = q * q - len * k;
        const d = det >= 0 && q > 0 ? (q - sqrt(det)) / len : Infinity;
        if (ring) {
          const h0 = plane / (frame.axis[0] * x + frame.axis[1] * y + frame.axis[2] * z);
          if (h0 > 0 && h0 < d) {
            const rx = (h0 * x - X) / r,
              ry = (h0 * y - Y) / r,
              rz = (h0 * z - Z) / r,
              rr = rx * rx + ry * ry + rz * rz;
            if (rr > 1.49 && rr < 4.14 && (rr < 2.93 || rr > 3.08)) {
              const shade = rx * L + ry * M + rz * N;
              const albedo =
                (shade < 0 && rr - shade * shade < 1 ? 0.24 : 1) *
                (0.83 + 0.12 * cos(68 * rr) + 0.08 * sin(23 * rr));
              for (let n = 0; n < 3; n++) data[off + n] = albedo * (0.58 * fire[n] + 0.42 * tint[n]);
              data[off + 3] = 210 + 38 * sin(9 * rr);
              continue;
            }
          }
        }
        if (!(d > 0 && d < Infinity)) continue;
        const nx = (d * x - X) / r,
          ny = (d * y - Y) / r,
          nz = (d * z - Z) / r;
        let at = 0;
        if (m && solar) at = sampleAt(m, nx, ny, nz, sceneTime * 0.009);
        else if (m) {
          const { textureX: u, axis: v, textureZ: w } = frame;
          at = sampleAt(
            m,
            nx * u[0] + ny * u[1] + nz * u[2],
            nx * v[0] + ny * v[1] + nz * v[2],
            nx * w[0] + ny * w[1] + nz * w[2],
            0,
          );
        }
        const lum = solar ? 1 : 0.11 + 1.04 * sqrt(max(0, nx * L + ny * M + nz * N));
        const rim = pow(clamp(1 - sqrt(det / len) / r), 3) * (0.35 + 0.5 * lum);
        for (let n = 0; n < 3; n++)
          data[off + n] = (m ? m.pix[at + n] : tint[n]) * lum + tint[n] * rim + light[n] * pulse * 0.28;
        data[off + 3] = 255;
      }
    }
    const buf = p ? tile : sky;
    if (!p) stamp = key;
    buf.putImageData(img, 0, 0, 0, 0, w, h);
    c.drawImage(buf.canvas, 0, 0, w, h, x0, y0, x1 - x0, y1 - y0);
  }
  function render(t) {
    c.setTransform(D, 0, 0, D, 0, 0);
    if (maps[-2]) raster(null, t);
    else {
      c.fillStyle = color(ink);
      c.fillRect(0, 0, W, H);
    }
    for (const s of stars) {
      const [x, y, z] = project(cam.eye.map((v, i) => v + s[i] * 200));
      if (z > 0 && x >= 0 && y >= 0 && x <= W && y <= H) {
        if (s[3] > 1.11) spark(c, x, y, 6, light, 0.72);
        else circle(c, x, y, s[3], color(light, 0.73));
      }
    }
    function path(p, n, col, alpha, span, weight) {
      c.beginPath();
      let active = false;
      for (let j = 0; j <= n; j++) {
        const a = p ? p.angle - (span * j) / n : 0,
          d = p ? p.d : (20 * j) / n;
        const [x, y, z] = project([d * cos(a), 0, d * sin(a)]);
        if (!(z > 0.04)) {
          active = false;
          continue;
        }
        if (active) c.lineTo(x, y);
        else c.moveTo(x, y);
        active = true;
      }
      c.strokeStyle = color(col, alpha);
      c.lineWidth = weight;
      c.stroke();
    }
    for (const p of bodies) {
      if (hypot(...p.pos.map((x, i) => x - cam.eye[i])) < 5 * p.r) continue;
      path(p, 224, mix(palette[p.i], light, 0.57), 0.36, TAU, 0.82);
      path(p, 28, palette[p.i], 0.67, 0.41, 1.5);
    }
    path(null, 56, gold, 0.18, 0, 7);
    path(null, 56, fire, 0.95, 0, 1.3);
    const depth = (p) => project(p.pos)[2];
    for (const p of [sunBody, ...bodies].sort((a, b) => depth(b) - depth(a))) raster(p, t);
  }
  return { load, render };
}
