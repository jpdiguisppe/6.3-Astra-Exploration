// Low-resolution, depth-tested software path for displays without WebGL.
function drawSurface2D(view, ground, canvas) {
  const { eye, right, up, fwd, tan, sun } = view,
    { terrain, scenery, i } = ground;
  const c = canvas.getContext("2d"),
    width = canvas.width,
    height = canvas.height;
  const scale = min(1, 560 / width, 360 / height),
    w = max(1, floor(width * scale)),
    h = max(1, floor(height * scale));
  const F = h / (2 * tan),
    fog = gain(view.fog, 255),
    aspect = w / h;
  let cache = ground.soft;
  if (!cache) {
    const blocks = new Map();
    function face(a, b, d, col) {
      const k = 4096 * floor(a[0] / 24) + floor(a[2] / 24);
      if (!blocks.has(k)) blocks.set(k, { p: [], lo: [1e4, 1e4, 1e4], hi: [-1e4, -1e4, -1e4] });
      const g = blocks.get(k);
      for (const v of [a, b, d])
        for (let n = 0; n < 3; n++) {
          g.lo[n] = min(g.lo[n], v[n]);
          g.hi[n] = max(g.hi[n], v[n]);
          g.p.push(v[n]);
        }
      g.p.push(...col);
    }
    const soil = [
      [59, 138, 93],
      [182, 216, 237],
      [101, 53, 45],
      [134, 93, 160],
      [214, 142, 73],
      [40, 142, 162],
    ][i];
    const axis = [];
    for (let v = -92; v <= 92; v++) axis.push(v * 2.5 + Math.sign(v) * max(0, abs(v) - 64) * 5);
    let prev;
    for (const z of axis) {
      const row = axis.map((x) => [x, terrain.height(x, z), z]);
      if (prev)
        for (let j = 1; j < row.length; j++) {
          const a = prev[j - 1],
            b = prev[j],
            d = row[j - 1],
            e = row[j];
          const step = e[0] - d[0],
            dx = (a[1] - b[1]) / step,
            dz = (a[1] - d[1]) / (d[2] - a[2]);
          const k = 0.51 + 0.68 * max(0, dot(sun, unit([dx, 1, dz]))) + 0.16 * noise(e[0] * 0.22, z * 0.22);
          face(a, d, b, gain(soil, k));
          face(b, d, e, gain(soil, k * 0.96));
        }
      prev = row;
    }
    const m = scenery.mesh;
    for (let j = 0; j < m.length; j += 30) {
      const lum = m[j + 9];
      if (lum < 0) continue;
      const base =
        0.47 + 0.17 * m[j + 7] + 0.65 * max(0, m[j + 6] * sun[0] + m[j + 7] * sun[1] + m[j + 8] * sun[2]);
      face(
        m.subarray(j, j + 3),
        m.subarray(j + 10, j + 13),
        m.subarray(j + 20, j + 23),
        gain(m.subarray(j + 3, j + 6), 255 * (base + (1.36 - base) * lum)),
      );
    }
    cache = ground.soft = {
      groups: [...blocks.values()].map((g) => ({
        center: mix(g.lo, g.hi, 0.5),
        r: len(sub(g.hi, g.lo)) * 0.5,
        v: new Float32Array(g.p),
      })),
    };
  }
  if (cache.w !== w || cache.h !== h) {
    const buf = surface(w, h);
    Object.assign(cache, { buf, w, h, img: buf.createImageData(w, h), depth: new Float32Array(w * h) });
  }
  const { buf, img, depth } = cache,
    pixels = img.data,
    packed = new Uint32Array(pixels.buffer);
  depth.fill(0);
  packed.fill(0);
  const horizon = clamp(0.5 + (fwd[1] * F) / (max(0.01, up[1]) * h));
  const sky = c.createLinearGradient(0, (horizon - 0.9) * height, 0, max(0.01, horizon) * height);
  sky.addColorStop(0, color(gain(fog, 0.108)));
  sky.addColorStop(0.62, color(gain(fog, 0.43)));
  sky.addColorStop(1, color(fog));
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = sky;
  c.fillRect(0, 0, width, height);
  const rng = seeded(129);
  for (let j = 0; j < 560; j++) {
    const a = rng() * TAU,
      v = rng(),
      s = sqrt(1 - v * v),
      ray = j ? [s * cos(a), v, s * sin(a)] : sun;
    const z = dot(ray, fwd);
    if (z < 0.1) continue;
    const k = height / (2 * tan * z),
      x = width * 0.5 + dot(ray, right) * k,
      y = height * 0.5 - dot(ray, up) * k;
    if (!j) {
      glow(c, x, y, k * 0.24, fire, 0.9);
      circle(c, x, y, 0.031 * k, color(light));
    } else if (x >= 0 && x < width && y > 0 && y < height) circle(c, x, y, 0.74 * D, color(light, v * 0.68));
  }
  function triangle(a, b, d, rgb) {
    if (a.y > b.y) [a, b] = [b, a];
    if (b.y > d.y) [b, d] = [d, b];
    if (a.y > b.y) [a, b] = [b, a];
    const y1 = max(0, Math.ceil(a.y)),
      y2 = min(h, Math.ceil(d.y));
    for (let y = y1; y < y2; y++) {
      const l = y < b.y ? a : b,
        r = y < b.y ? b : d;
      const s = (y - a.y) / (d.y - a.y),
        t = (y - l.y) / (r.y - l.y);
      let x0 = a.x + s * (d.x - a.x),
        x1 = l.x + t * (r.x - l.x),
        z0 = a.z + s * (d.z - a.z),
        z1 = l.z + t * (r.z - l.z);
      if (x0 > x1) {
        [x0, x1] = [x1, x0];
        [z0, z1] = [z1, z0];
      }
      const dx = (z1 - z0) / (x1 - x0),
        limit = min(w, Math.ceil(x1));
      for (let x = max(0, Math.ceil(x0)); x < limit; x++) {
        const p = y * w + x,
          z = z0 + (x - x0) * dx;
        if (z > depth[p]) {
          depth[p] = z;
          packed[p] = rgb;
        }
      }
    }
  }
  const sx = tan * aspect,
    rx = sqrt(1 + sx * sx),
    ry = sqrt(1 + tan * tan);
  for (const { center, r, v } of cache.groups) {
    const rel = sub(center, eye),
      f = dot(rel, fwd);
    if (f < -r || abs(dot(rel, right)) > f * sx + r * rx || abs(dot(rel, up)) > f * tan + r * ry) continue;
    for (let j = 0; j < v.length; j += 12) {
      const pts = [];
      for (let k = j; k < j + 9; k += 3) {
        const x = v[k] - eye[0],
          y = v[k + 1] - eye[1],
          z = v[k + 2] - eye[2];
        pts.push({
          x: x * right[0] + y * right[1] + z * right[2],
          y: x * up[0] + y * up[1] + z * up[2],
          z: x * fwd[0] + y * fwd[1] + z * fwd[2],
        });
      }
      if (pts.every((p) => p.z < 0.05)) continue;
      const poly = [];
      for (let k = 0; k < 3; k++) {
        const a = pts[k],
          b = pts[(k + 1) % 3];
        if (a.z >= 0.05) poly.push(a);
        if (a.z < 0.05 !== b.z < 0.05) {
          const t = (0.05 - a.z) / (b.z - a.z);
          poly.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 0.05 });
        }
      }
      const fogAmt = clamp((pts[0].z + pts[1].z + pts[2].z) / 792);
      let rgb = 0xff000000;
      for (let n = 0; n < 3; n++) rgb |= min(255, v[j + 9 + n] * (1 - fogAmt) + fog[n] * fogAmt) << (n * 8);
      for (const p of poly) {
        p.z = 1 / p.z;
        p.x = w * 0.5 + p.x * F * p.z;
        p.y = h * 0.5 - p.y * F * p.z;
      }
      triangle(poly[0], poly[1], poly[2], rgb);
      if (poly.length === 4) triangle(poly[0], poly[2], poly[3], rgb);
    }
  }
  buf.putImageData(img, 0, 0);
  c.drawImage(buf.canvas, 0, 0, width, height);
  c.restore();
}
