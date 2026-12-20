// The software path shares the exact spherical mesh used by the walking physics.
// Store only batch bounds and display colors in addition to the existing geometry.
function softGlobe(ground) {
  const { terrain, scenery, i, R } = ground;
  const soil = [
    [66, 147, 97],
    [183, 220, 248],
    [105, 55, 45],
    [149, 105, 174],
    [225, 151, 81],
    [46, 153, 176],
  ][i];
  const groups = [];
  let inner = Infinity;
  function group(start, count, props) {
    if (!count) return;
    const v = props ? scenery.mesh : terrain.vertices;
    const end = start + count;
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity;
    let x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity,
      outer = 0;
    for (let j = start; j < end; j++) {
      const n = props ? 10 * j : 8 * terrain.indices[j];
      const x = v[n],
        y = v[n + 1],
        z = v[n + 2];
      x0 = min(x0, x);
      y0 = min(y0, y);
      z0 = min(z0, z);
      x1 = max(x1, x);
      y1 = max(y1, y);
      z1 = max(z1, z);
      const d2 = x * x + y * y + z * z;
      if (!props) inner = min(inner, d2);
      outer = max(outer, d2);
    }
    groups.push({
      start,
      end,
      props,
      outer,
      colors: null,
      x: (x0 + x1) * 0.5,
      y: (y0 + y1) * 0.5,
      z: (z0 + z1) * 0.5,
      r: 0.5 * hypot(x1 - x0, y1 - y0, z1 - z0),
    });
  }
  for (const p of terrain.patches) group(p.start, p.count, false);
  for (const p of scenery.batches) group(p.first, p.count, true);

  // Reuse display colors until the transported light has moved by half a degree.
  function shade(g, lightAxis) {
    if (g.colors && dot(g.lightAxis, lightAxis) > 0.99996) return g.colors;
    g.lightAxis = lightAxis.slice();
    const { start, end, props } = g,
      v = props ? scenery.mesh : terrain.vertices;
    const rgb = g.colors || (g.colors = new Uint8ClampedArray(end - start));
    for (let j = start; j < end; j += 3) {
      const n = props ? 10 * j : 8 * terrain.indices[j];
      const x = v[n],
        y = v[n + 1],
        z = v[n + 2];
      const q = n + (props ? 6 : 4);
      const diffuse = max(0, v[q] * lightAxis[0] + v[q + 1] * lightAxis[1] + v[q + 2] * lightAxis[2]);
      const facing = clamp((x * v[q] + y * v[q + 1] + z * v[q + 2]) / R);
      const l = 0.39 + 0.16 * facing + 0.66 * diffuse;
      const k = j - start;
      if (props) {
        const lum = v[n + 9],
          factor = 255 * (l + (1.36 - l) * lum);
        rgb[k] = v[n + 3] * factor;
        rgb[k + 1] = v[n + 4] * factor;
        rgb[k + 2] = v[n + 5] * factor;
      } else {
        const fleck = noise(x * 0.22 + y * 0.18, z * 0.22 - y * 0.11);
        const color = l * (0.73 + 0.29 * fleck + 0.18 * facing) * v[n + 7];
        const glow = i === 2 && fleck > 0.86 ? (fleck - 0.86) * 1450 : 0;
        rgb[k] = soil[0] * color + glow;
        rgb[k + 1] = soil[1] * color + 0.23 * glow;
        rgb[k + 2] = soil[2] * color + 8 * (1 - diffuse);
      }
    }
    return rgb;
  }

  const rng = seeded(129);
  const stars = Array.from({ length: 1450 }, () => {
    const a = rng() * TAU,
      b = rng() * 2 - 1,
      s = sqrt(1 - b * b);
    return [s * cos(a), b, s * sin(a), rng()];
  });
  const moon = unit(
    [
      [0.436, 0.316, -1],
      [-0.32, 0.298, -1],
      [0.39, 0.298, -1],
      [-0.44, 0.31, -1],
      [-0.34, 0.33, -1],
      [0.33, 0.337, -1],
    ][i],
  );
  const tint = palette[[5, 0, 4, 1, 3, 2][i]];
  // A textured, sunlit satellite in a fixed celestial frame.
  const stamp = surface(160),
    map = stamp.createImageData(160, 160);
  const east = unit([-moon[2], 0, moon[0]]);
  const north = [-moon[1] * east[2], moon[0] * east[2] - moon[2] * east[0], moon[1] * east[0]];
  const L = unit(sub(ground.sky.sun, gain(moon, 0.62)));
  const lx = dot(L, east),
    ly = dot(L, north),
    lz = -dot(L, moon);
  for (let y = 0; y < 160; y++)
    for (let x = 0; x < 160; x++) {
      const a = (x - 79.5) / 80,
        b = (79.5 - y) / 80;
      if (a * a + b * b > 1) continue;
      const z = sqrt(1 - a * a - b * b);
      const band = noise((a + z) * 4, (b + 0.33 * a) * 25);
      const albedo = 0.53 + 0.6 * band + 0.28 * noise(28 * a, 28 * b);
      const phase = 0.1 + sqrt(max(0, a * lx + b * ly + z * lz + 0.023));
      const rim = (1 - z) ** 3 * (35 + 117 * phase);
      const k = 4 * (x + 160 * y);
      for (let t = 0; t < 3; t++) map.data[k + t] = tint[t] * phase * albedo + rim;
      map.data[k + 3] = 216;
    }
  stamp.putImageData(map, 0, 0);
  return { groups, shade, stars, moon, east, stamp, core: max(0, sqrt(inner) - 1.5) };
}

function drawSurface2D(view, ground, canvas) {
  const { eye, right, up, fwd, tan, sun } = view,
    { n, terrain, scenery, i } = ground;
  const c = canvas.getContext("2d"),
    width = canvas.width,
    height = canvas.height;
  const scale = min(1, 560 / width, 360 / height),
    w = max(1, floor(width * scale)),
    h = max(1, floor(height * scale));
  const F = h / (2 * tan),
    fog = gain(view.fog, 255),
    aspect = w / h;
  const cache = ground.soft || (ground.soft = softGlobe(ground));
  if (cache.w !== w || cache.h !== h) {
    const buf = surface(w, h);
    Object.assign(cache, { buf, w, h, img: buf.createImageData(w, h), depth: new Float32Array(w * h) });
  }
  const { buf, img, depth } = cache,
    packed = new Uint32Array(img.data.buffer);
  depth.fill(0);
  packed.fill(0);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  // Project the local tangent plane, even at the antipode and both poles.
  const scaleSky = height / (2 * tan);
  const vertical = dot(up, n),
    horizontal = dot(right, n);
  const span = scaleSky / max(0.001, vertical * vertical + horizontal * horizontal);
  const dx = horizontal * span,
    dy = -vertical * span,
    pitch = dot(fwd, n) + view.horizonDrop;
  const x0 = width * 0.5 - dx * pitch,
    y0 = height * 0.5 - dy * pitch;
  const sky = c.createLinearGradient(x0, y0, x0 + 0.78 * dx, y0 + 0.78 * dy);
  sky.addColorStop(0, color(fog));
  sky.addColorStop(0.36, color(gain(fog, 0.37)));
  sky.addColorStop(1, color(gain(fog, 0.064)));
  c.fillStyle = sky;
  c.fillRect(0, 0, width, height);
  const skyAxes = view.skyAxes || view;
  for (const ray of cache.stars) {
    const z = dot(ray, skyAxes.fwd),
      y = ray[1];
    if (z < 0.1 || y < 0.045) continue;
    const k = scaleSky / z,
      px = width * 0.5 + dot(ray, skyAxes.right) * k,
      py = height * 0.5 - dot(ray, skyAxes.up) * k;
    if (px > 0 && px < width && py > 0 && py < height)
      circle(c, px, py, (0.33 + 0.62 * ray[3]) * D, color(light, clamp(y * 1.9) * (0.33 + 0.48 * ray[3])));
  }
  const moon = view.localToWorld(cache.moon);
  for (const ray of [moon, sun]) {
    const z = dot(ray, fwd);
    if (z < 0.135 || dot(ray, n) < -0.3) continue;
    const k = scaleSky / z,
      x = width * 0.5 + dot(ray, right) * k,
      y = height * 0.5 - dot(ray, up) * k;
    if (ray === sun) {
      glow(c, x, y, k * 0.49, fire, 0.62, true);
      glow(c, x, y, k * 0.142, fire, 0.82);
      circle(c, x, y, k * (i === 2 ? 0.042 : 0.03), color(light));
    } else {
      const r = k * [0.161, 0.115, 0.137, 0.175, 0.116, 0.127][i];
      glow(c, x, y, 1.75 * r, palette[i], 0.38);
      c.save();
      c.translate(x, y);
      const east = view.localToWorld(cache.east);
      c.rotate(Math.atan2(-dot(east, up), dot(east, right)));
      c.drawImage(cache.stamp.canvas, -r, -r, 2 * r, 2 * r);
      c.restore();
    }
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
  const pts = Array.from({ length: 3 }, () => ({ x: 0, y: 0, z: 0 }));
  const poly = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0 }));
  const near = 0.045,
    core2 = cache.core * cache.core;
  const horizon = sqrt(max(0, dot(eye, eye) - core2));
  for (const g of cache.groups) {
    const x = g.x - eye[0],
      y = g.y - eye[1],
      z = g.z - eye[2],
      r = g.r;
    // Rays beyond the sum of the two tangent distances must cross solid ground.
    const reach = horizon + sqrt(max(0, g.outer - core2)) + r;
    if (x * x + y * y + z * z > reach * reach) continue;
    const f = x * fwd[0] + y * fwd[1] + z * fwd[2];
    if (
      f < near - r ||
      abs(x * right[0] + y * right[1] + z * right[2]) > f * sx + r * rx ||
      abs(x * up[0] + y * up[1] + z * up[2]) > f * tan + r * ry
    )
      continue;
    const rgb = cache.shade(g, sun);
    const v = g.props ? scenery.mesh : terrain.vertices;
    for (let j = g.start; j < g.end; j += 3) {
      if (g.props && v[j * 10 + 9] < 0) continue;
      for (let k = 0; k < 3; k++) {
        const a = g.props ? (j + k) * 10 : terrain.indices[j + k] * 8;
        const X = v[a] - eye[0],
          Y = v[a + 1] - eye[1],
          Z = v[a + 2] - eye[2];
        const p = pts[k];
        p.x = X * right[0] + Y * right[1] + Z * right[2];
        p.y = X * up[0] + Y * up[1] + Z * up[2];
        p.z = X * fwd[0] + Y * fwd[1] + Z * fwd[2];
      }
      if (pts[0].z < near && pts[1].z < near && pts[2].z < near) continue;
      let count = 0;
      for (let k = 0; k < 3; k++) {
        const a = pts[k],
          b = pts[(k + 1) % 3];
        if (a.z >= near) {
          const p = poly[count++];
          p.z = 1 / a.z;
          p.x = w * 0.5 + a.x * F * p.z;
          p.y = h * 0.5 - a.y * F * p.z;
        }
        if (a.z < near !== b.z < near) {
          const t = (near - a.z) / (b.z - a.z),
            p = poly[count++];
          p.z = 1 / near;
          p.x = w * 0.5 + (a.x + (b.x - a.x) * t) * F * p.z;
          p.y = h * 0.5 - (a.y + (b.y - a.y) * t) * F * p.z;
        }
      }
      const haze = clamp((pts[0].z + pts[1].z + pts[2].z) / (726 + 9 * view.altitude));
      let fill = 0xff000000;
      for (let t = 0; t < 3; t++) fill |= (rgb[j - g.start + t] * (1 - haze) + fog[t] * haze) << (8 * t);
      triangle(poly[0], poly[1], poly[2], fill);
      if (count === 4) triangle(poly[0], poly[2], poly[3], fill);
    }
  }
  buf.putImageData(img, 0, 0);
  c.drawImage(buf.canvas, 0, 0, width, height);
  c.restore();
}
