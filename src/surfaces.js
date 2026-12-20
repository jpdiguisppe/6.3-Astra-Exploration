// Value noise in sphere coordinates. The same meridian meets itself seamlessly.
function geofield(x, y, z) {
  const a = floor(x),
    b = floor(y),
    c = floor(z),
    h = a + b * 173 + c * 2719;
  let u = x - a,
    v = y - b,
    w = z - c;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  return (
    (1 - w) *
      ((1 - v) * (grid[h & 65535] * (1 - u) + grid[(h + 1) & 65535] * u) +
        v * (grid[(h + 173) & 65535] * (1 - u) + grid[(h + 174) & 65535] * u)) +
    w *
      ((1 - v) * (grid[(h + 2719) & 65535] * (1 - u) + grid[(h + 2720) & 65535] * u) +
        v * (grid[(h + 2892) & 65535] * (1 - u) + grid[(h + 2893) & 65535] * u))
  );
}
function planetMap(i, width = 1024) {
  const height = width >> 1,
    c = surface(width, height),
    im = c.createImageData(width, height),
    rgba = im.data;
  const g = geofield,
    cream = mix(fire, light, 0.77);
  const cols = [
    [gain(orange, 0.65), orange, mix(orange, gold, 0.76), fire, cream, light],
    [
      gain(palette[5], 0.19),
      gain(palette[5], 0.43),
      gain(palette[0], 0.79),
      mix(palette[0], fire, 0.3),
      mix(palette[0], light, 0.42),
      light,
    ],
    [
      gain(violet, 0.19),
      gain(blue, 0.43),
      mix(blue, palette[1], 0.27),
      mix(palette[1], light, 0.18),
      mix(palette[5], light, 0.63),
      light,
    ],
    [
      gain(mix(palette[2], ink, 0.5), 0.34),
      gain(palette[2], 0.44),
      mix(palette[2], orange, 0.43),
      mix(palette[2], fire, 0.41),
      mix(orange, gold, 0.21),
      fire,
    ],
    [
      gain(violet, 0.22),
      gain(palette[3], 0.39),
      gain(palette[3], 0.7),
      mix(palette[3], light, 0.13),
      mix(palette[3], light, 0.52),
      light,
    ],
    [
      gain(palette[2], 0.41),
      mix(palette[2], orange, 0.25),
      mix(palette[4], palette[2], 0.37),
      mix(palette[4], cream, 0.48),
      mix(palette[4], cream, 0.78),
      cream,
    ],
    [
      gain(violet, 0.29),
      gain(blue, 0.41),
      mix(blue, palette[5], 0.25),
      palette[5],
      mix(palette[5], light, 0.57),
      light,
    ],
  ][i + 1];
  const ramp = new Uint8ClampedArray(3 * 256);
  for (let l = 0; l < 256; l++) {
    const q = l / 51,
      k = min(4, floor(q));
    ramp.set(mix(cols[k], cols[k + 1], q - k), 3 * l);
  }
  const cx = new Float32Array(width),
    cy = new Float32Array(width);
  for (let a = 0; a < width; a++) {
    cx[a] = cos(((a + 0.5) * TAU) / width);
    cy[a] = sin(((a + 0.5) * TAU) / width);
  }
  // Longitude, latitude, longitudinal and latitudinal radii, circulation.
  const storms =
    i === 4
      ? [
          [0.22, -0.29, 0.49, 0.235, 1],
          [0.39, 0.25, 0.24, 0.14, -1],
          [0.57, -0.42, 0.2, 0.091, 1],
          [0.74, 0.35, 0.293, 0.163, 1],
          [0.86, -0.2, 0.38, 0.18, -1],
          [0.051, 0.13, 0.174, 0.101, -1],
        ]
      : [
          [0.16, 0.18, 0.31, 0.179, -1],
          [0.46, -0.28, 0.49, 0.22, 1],
          [0.82, 0.39, 0.27, 0.144, -1],
          [0.65, -0.14, 0.18, 0.115, -1],
        ];
  let p = 0;
  for (let b = 0; b < height; b++) {
    const lat = (0.5 - (b + 0.5) / height) * PI,
      Z = sin(lat),
      rr = cos(lat),
      pole = abs(Z);
    const local = storms.filter((s) => abs(lat - s[1]) < s[3]);
    for (let a = 0; a < width; a++) {
      let x = rr * cx[a],
        y = rr * cy[a],
        z = Z,
        tone = 0,
        cloud = 0;
      if (i >= 4) {
        let center = 0,
          border = 0;
        for (let j = 0; j < local.length; j++) {
          const s = local[j],
            du = ((a + 0.5) / width - s[0]) * TAU,
            u = du / s[2],
            v = (lat - s[1]) / s[3],
            q = u * u + v * v;
          if (q > 1) continue;
          const f = s[4] * (1 - q) * (1 - q) * 6.7,
            cf = cos(f),
            sf = sin(f);
          const l = s[1] + s[3] * (v * cf + u * sf),
            lon = s[0] * TAU + s[2] * (u * cf - v * sf);
          z = sin(l);
          x = cos(l) * cos(lon);
          y = cos(l) * sin(lon);
          center = clamp(1.19 - 5 * q);
          border = clamp(1 - abs(0.29 - q) * 13);
        }
        const eddy = g(4 * x + 1, 4 * y, 11 * z + 3) - 0.5;
        const shear = z + (i === 4 ? 0.058 : 0.033) * eddy;
        const dust = g(x * 21 + eddy, y * 21, 65 * shear) - 0.5;
        const line = shear + 0.013 * dust + 0.004 * (g(50 * x, 50 * y, 104 * shear) - 0.5);
        const belts = noise(32 + i, 11.4 * line + 11) - 0.5;
        const bands = noise(24 + i, 37 * line) - 0.5;
        const ribbon = noise(53 + i, 95 * line) - 0.5;
        const streak = g(9 * x, 9 * y, 144 * line) - 0.5;
        const grain = g(69 * x, 69 * y, 260 * line) - 0.5;
        tone =
          (i === 4 ? 0.65 : 0.47) -
          pole * pole * 0.126 +
          (i === 4 ? 1 : 0.67) * (0.39 * belts + 0.23 * bands + 0.103 * ribbon) +
          0.124 * streak +
          0.11 * dust +
          0.073 * grain +
          0.044 * eddy;
        tone += 0.087 * border - center * (i === 4 ? 0.27 : 0.29);
        if (i === 5) tone += clamp(2.3 * streak + 1.54 * eddy - 0.69) * 0.36;
      } else if (i === -1) {
        const a0 = g(6 * x + 1, 6 * y, 6 * z) - 0.5;
        const a1 = g(15 * x, 15 * y + a0, 15 * z + 1) - 0.5;
        const a2 = g(31 * x + a1, 31 * y + a0, 31 * z) - 0.5;
        const a3 = g(77 * x + a0, 77 * y + a1, 77 * z + a2) - 0.5;
        const cells = g(159 * x + a3, 159 * y + a3, 159 * z + a2);
        const plume = a0 + 0.62 * a1 + 0.33 * a2;
        tone =
          0.603 +
          0.37 * plume +
          0.5 * a3 +
          0.33 * (cells - 0.5) -
          0.19 * clamp(1 - abs(a3) * 8) +
          0.25 * clamp(1 - abs(plume - 0.21) * 13) -
          0.28 * clamp((-plume - 0.41) * 6);
      } else {
        const h = i * 17 + 8;
        const f = g(x * 3 + h, y * 3, z * 3) - 0.5,
          o = g(5.1 * x, 5.1 * y + h, 5.1 * z) - 0.5;
        const u = x + 0.19 * o,
          v = y - 0.16 * f,
          w = z + 0.14 * o;
        const m = g(u * 9 + h, v * 9, w * 9) - 0.5,
          n = g(u * 20, v * 20 + h, w * 20) - 0.5;
        const r = g(u * 42 + m, v * 42, w * 42 + h) - 0.5;
        const grit = g(x * 85 + n, y * 85 + m, z * 85) - 0.5,
          grain = g(x * 187, y * 187, z * 187) - 0.5;
        const terrain = 0.76 * f + 0.43 * o + 0.34 * m + 0.21 * n + 0.11 * r + 0.071 * grit + 0.034 * grain;
        const rock = 0.12 * r + 0.097 * grit + 0.078 * grain;
        if (i === 0) {
          const sea = clamp(0.45 + terrain * 9);
          tone = 0.295 + 0.19 * sea + 0.24 * clamp(1 - abs(terrain - 0.011) * 26) + 0.52 * terrain + rock;
          const veil = g(5 * x, 5 * y, 13 * z + 2 * f) - 0.5;
          const fog = g(18 * x, 18 * y, 36 * z + 2.2 * veil) - 0.5;
          cloud = clamp(2.58 * veil + 1.02 * fog + 0.5 * r + 0.41 * grain - 0.442) * 0.72;
        } else if (i === 1) {
          const frost = pole * pole * 0.49 + terrain + 0.083 * n;
          const seam = abs(n + 0.36 * m + 0.14 * r + 0.018 * grit);
          tone =
            0.33 +
            0.84 * frost +
            0.148 * clamp(15 * (frost - 0.17)) +
            0.092 * clamp(1 - abs(frost - 0.19) * 54) +
            rock;
          tone += 0.203 * clamp(1 - seam * 26) - 0.105 * clamp(1 - abs(seam - 0.048) * 32);
        } else if (i === 2) {
          const fissure = abs(m + 0.47 * n + 0.16 * r + 0.053 * grit);
          const lava = clamp(1 - fissure * 24) * clamp(5 * (-terrain + 0.096));
          tone =
            0.335 +
            0.49 * terrain +
            0.18 * n +
            rock +
            0.13 * abs(sin(terrain * 33 + o)) -
            0.14 * clamp(1 - fissure * 8);
          tone += clamp(lava * 1.76) * 0.68;
        } else {
          tone = 0.427 + 0.41 * terrain + 0.102 * clamp(1 + 6 * terrain) + 0.18 * n + rock * 1.3;
        }
      }
      const index = 3 * floor(255 * clamp(tone));
      for (let k = 0; k < 3; k++) rgba[p++] = ramp[index + k] * (1 - cloud) + cloud * light[k];
      rgba[p++] = 255;
    }
  }
  // Crater rims, basin floors and bright radial ejecta in local tangent planes.
  if (i === 3 || i === 2) {
    const rng = seeded(5623 + i),
      count = i === 3 ? 420 : 97;
    for (let n = 0; n < count; n++) {
      const xc = width * rng(),
        yc = height * (0.085 + 0.83 * rng()),
        shrink = sin((yc * PI) / height);
      const rad = width * (0.0021 + 0.034 * pow(rng(), 15)) * min(1, shrink * 1.73) * (i === 3 ? 1 : 0.55);
      const fuzz = 5 + floor(rng() * 14),
        spread = rad * 1.7;
      for (let y = max(0, floor(yc - spread)); y < min(height, yc + spread); y++)
        for (let x = floor(xc - spread / shrink); x < xc + spread / shrink; x++) {
          const dx = ((x + 0.5 - xc) * shrink) / rad,
            dy = (y + 0.5 - yc) / rad,
            d2 = dx * dx + dy * dy;
          if (d2 > 2.89) continue;
          const d = sqrt(d2),
            ang = Math.atan2(dy, dx),
            edge = d + 0.019 * sin(ang * fuzz) + 0.024 * cos(ang * 4);
          const rays = clamp(0.57 * sin(ang * fuzz) + 0.47 * cos(ang * 29));
          const gain =
            (0.244 * clamp(1 - abs(edge - 0.97) * 8) +
              0.145 * clamp(1 - abs(edge - 1.08) * 2) * rays -
              0.23 * clamp((0.946 - edge) * 6) +
              0.26 * clamp(1 - edge * 5)) *
            (i === 3 ? 1 : 0.47);
          const k = 4 * (y * width + ((x + width) % width));
          for (let j = 0; j < 3; j++) rgba[k + j] += gain * (gain > 0 ? light[j] : rgba[k + j]);
        }
    }
  }
  c.putImageData(im, 0, 0);
  return c.canvas;
}
