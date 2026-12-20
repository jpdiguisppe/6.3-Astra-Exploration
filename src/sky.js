function skyMap(width = 2048) {
  const out = surface(width, width / 2),
    w = min(width, 1280),
    h = w >> 1,
    c = surface(w, h);
  const sky = c.createImageData(w, h),
    pixels = sky.data,
    rng = seeded(6387);
  const night = mix(ink, mix(blue, violet, 0.65), 0.028);
  const haze = mix(blue, violet, 0.49),
    ice = mix(blue, light, 0.27),
    rose = mix(magenta, orange, 0.24);
  const knot = mix(magenta, light, 0.67);
  const sx = new Float32Array(w),
    sz = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const t = TAU * ((i + 0.5) / w - 0.5);
    sx[i] = sin(t);
    sz[i] = cos(t);
  }
  let k = 0;
  // Evaluate the nebula in a tilted galactic plane on the unit sky sphere.
  for (let j = 0; j < h; j++) {
    const lat = PI * ((j + 0.5) / h - 0.5),
      y = sin(lat),
      r = cos(lat);
    for (let i = 0; i < w; i++) {
      const x = r * sx[i],
        z = r * sz[i],
        height = y + 0.53 * x - 0.34 * z;
      let b = 0.016,
        g = 0,
        a = 0,
        l = 0;
      if (abs(height) < 0.77) {
        const edge = clamp((abs(x) - 0.46) * 3.5),
          bend = edge * edge * (3 - 2 * edge);
        const u = x - 0.54 * y + 0.33 * z + (bend ? bend * 0.56 * (clouds(y * 4, z * 6, 3) - 0.47) : 0);
        const v =
          y + 0.52 * x - 0.56 * z + (bend ? bend * 0.37 * (clouds(z * 4 + 5, y * 5 + 9, 3) - 0.46) : 0);
        const warp = clouds(6.1 * u + 3, 7 * v + 16, 4) - 0.48;
        const fog = clouds(8.3 * u - 14, 8.3 * v + 0.86 * warp, 4) - 0.48;
        const d = height + 0.32 * warp + 0.13 * fog;
        const s = 12 * u + 1.42 * warp,
          t = 14 * v + 1.68 * fog;
        const gas = clouds(s, t, 5) - 0.5;
        const dust =
          clouds(s * 1.73 + t * 0.52 + 1.42 * gas + 8, t * 1.2 - s * 0.37 + 0.6 * gas + 5, 4) - 0.48;
        const streak = d + 0.13 * gas + 0.065 * dust;
        const body = clamp(1 - abs(streak) * 1.9);
        const thin = clamp(1 - abs(streak) * 6.5);
        const split = clamp(abs(streak + 0.063 * dust - 0.018) * 19);
        const bloom = body * body * (0.54 + clamp(0.48 + warp * 2.8)) * (0.51 + clamp(0.4 + gas * 2.9));
        const detail = clamp(0.32 + 1.7 * dust + 1.18 * gas);
        const ridge = thin * thin * (0.19 + 0.81 * split) * (0.29 + detail) * (0.72 + fog * 2.25);
        const tint = clamp(0.34 + warp * 2.4 + 0.29 * sin(6 * u));
        const diffuse = bloom * (0.065 + 0.21 * detail) * (0.4 + split * 0.6);
        b += diffuse * (1.1 - 0.53 * tint) + body * body * 0.035;
        g = (0.11 * diffuse + 0.62 * ridge) * (1 - tint);
        a = tint * (diffuse * 0.94 + 0.84 * ridge) + 0.1 * ridge;
        l = max(0, detail - 0.51) * max(0, ridge) * 1.34;
      }
      const grain = (rng() - 0.5) * (3.4 + 14 * (a + b + g));
      for (let n = 0; n < 3; n++)
        pixels[k++] = night[n] + b * haze[n] + g * ice[n] + a * rose[n] + l * knot[n] + grain;
      pixels[k++] = 255;
    }
  }
  c.putImageData(sky, 0, 0);
  out.imageSmoothingEnabled = true;
  out.drawImage(c.canvas, 0, 0, width, width / 2);
  out.globalCompositeOperation = "lighter";
  const tints = [light, mix(light, blue, 0.43), mix(light, magenta, 0.29), mix(light, gold, 0.3)];
  // Uniform solid angle, with an additional population along the galactic disk.
  for (let i = 0; i < 17200; i++) {
    const t = TAU * (rng() - 0.5);
    const v =
      i < 10400
        ? Math.asin(rng() * 2 - 1)
        : Math.atan(0.34 * cos(t) - 0.53 * sin(t)) + 0.48 * (rng() + rng() + rng() - 1.5);
    const x = width * (0.5 + t / TAU),
      y = width * (0.25 + v / TAU),
      scale = width / 2048;
    const spread = scale / max(0.18, cos(v)),
      size = rng(),
      tone = tints[floor(rng() * 4)];
    if (size < 0.986) {
      const p = 0.43 + size * size * 0.72;
      out.fillStyle = color(tone, 0.13 + size * size * size * 0.47);
      out.fillRect(x, y, p * spread, p * scale);
    } else {
      const p = 0.6 + pow(rng(), 4) * 0.74;
      out.save();
      out.translate(x, y);
      out.scale(spread, scale);
      glow(out, 0, 0, p * 9, tone, 0.34, true);
      if (p > 1.03) spark(out, 0, 0, p * 5, tone, 0.66);
      else circle(out, 0, 0, p, color(tone, 0.74));
      out.restore();
    }
  }
  out.globalCompositeOperation = "source-over";
  return out.canvas;
}
