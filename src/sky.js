// Equirectangular sky. The unit vectors keep the painted dust lane continuous
// through the meridian and both poles. Stars are separate, pixel-sized lights.
function skyMap(width = 2048) {
  const w = min(width, 1792),
    h = w >> 1,
    c = surface(w, h);
  const sky = c.createImageData(w, h),
    dst = sky.data,
    rng = seeded(6387);
  const sx = new Float32Array(w),
    sz = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const t = TAU * ((i + 0.5) / w - 0.5);
    sx[i] = sin(t);
    sz[i] = cos(t);
  }
  // Soft falloff from a ridge of hot dust, without a hard edge at its bounds.
  const halo = (v) => 1 / (1 + v * v);
  let k = 0;
  for (let j = 0; j < h; j++) {
    const lat = PI * ((j + 0.5) / h - 0.5),
      y = sin(lat),
      r = cos(lat);
    for (let i = 0; i < w; i++) {
      const x = r * sx[i],
        z = r * sz[i];
      const d = y + 0.61 * x - 0.37 * z;
      const m = x - 0.61 * y + 0.23 * z;
      const u = 8 * m + 2.7 * z,
        v = 10 * d + 4 * z;
      const wisp = clouds(0.31 * u + 8, 0.5 * v + 7, 3) - 0.49;
      const background = halo(d * 2.7 + wisp) * (0.75 + wisp);
      let red = 3 + 4 * background,
        green = 6 + 13 * background,
        blue = 15 + 27 * background;
      if (abs(d) < 0.995) {
        // Separate the hot core, a wider field of blue reflection nebulae,
        // and the much nearer dark clouds that cut across both.
        const warp = clouds(u * 0.87 + 19, v + 39 + wisp, 4) - 0.49;
        const drift = clouds(u + 8 + warp * 1.2, v * 0.78 + 0.93 * wisp, 4) - 0.49;
        const X = u + drift * 1.34 + wisp * 1.09;
        const Y = v + warp * 1.68 + wisp * 0.61;
        const curl = clouds(2.3 * X + 41, 3.1 * Y + 8, 5) - 0.5;
        const veil = clouds(4.7 * X - 0.9 * curl + 16, 6.1 * Y + 3.4 * curl, 4) - 0.49;
        const grain = noise(19 * X, 25 * Y) - 0.5;
        const ridge = d + 0.48 * wisp + 0.23 * warp + 0.085 * curl + 0.049 * veil;
        const scatter = 0.58 + 0.53 * sin(6 * m + 3 * z + warp) + drift;
        const knots = clamp(0.6 + 2.4 * drift + 1.22 * veil + 0.38 * grain);
        const gas = ridge + 0.045 * veil + 0.018 * grain;
        const smoke = warp * 0.48 + curl * 0.73 + veil * 0.63 + 0.19 * grain;
        const rift = abs(ridge + 0.077 * smoke + 0.096 * drift - 0.031);
        const dust = clamp(0.04 + 2.1 * smoke + 1.21 * halo(30 * rift));
        const light = max(0, 0.85 + 0.55 * scatter - 0.97 * wisp + 0.48 * veil);
        const disk = halo(gas * 5.5) * (0.24 + knots * 0.65) + 0.52 * halo(gas * 13);
        const silk = halo(gas * 32) * (0.12 + 0.51 * knots) * (1 - 0.66 * dust);
        const emission = light * (disk + silk) * (1 - 0.78 * dust);
        const warm = clamp(0.27 + 0.63 * sin(3.9 * m + z - 1.05) + 0.66 * drift);
        const turquoise = clamp(0.48 + 0.58 * sin(4 * m - 1.1) + drift * 0.8);
        const core = max(0, emission - 0.56);
        const fade = clamp(3.2 * (0.99 - abs(d)));
        red += fade * (emission * (12 + warm * 118) + 58 * core);
        green += fade * (emission * (39 + 36 * turquoise + 18 * warm) + 41 * core);
        blue += fade * (emission * (92 - 44 * warm - 11 * turquoise) + 35 * core);
      }
      const grit = (rng() - 0.5) * (2 + 0.11 * green);
      dst[k++] = red + grit;
      dst[k++] = green + grit;
      dst[k++] = blue + grit;
      dst[k++] = 255;
    }
  }
  c.putImageData(sky, 0, 0);
  return c.canvas;
}

// A spherical star catalogue shared by WebGL and the software renderer.
// Radius here is apparent brightness in screen space, independent of sky LOD.
function starCatalogue() {
  const rng = seeded(5178),
    result = [];
  const add = (t, b, size) => {
    const r = cos(b);
    result.push(sin(t) * r, -sin(b), -cos(t) * r, size, rng());
  };
  const disk = (t) => Math.atan(0.37 * cos(t) - 0.61 * sin(t));
  const bell = () => rng() + rng() + rng() + rng() - 2;
  for (let i = 0; i < 27200; i++) {
    const t = TAU * (rng() - 0.5);
    const b = i < 14800 ? Math.asin(rng() * 2 - 1) : disk(t) + 0.29 * bell();
    const size = 0.32 + 0.46 * pow(rng(), 3) + 1.05 * pow(rng(), 13) + 1.84 * pow(rng(), 150);
    add(t - 0.65 * TAU, b, size);
  }
  for (let i = 0; i < 30; i++) {
    const t = TAU * rng(),
      b = disk(t) + 0.5 * bell();
    const spread = 0.021 + 0.06 * rng();
    add(t - 0.65 * TAU, b, 1.6 + 1.26 * rng());
    for (let j = 0; j < 120; j++) {
      const d = spread * (0.12 + rng());
      add(t - 0.65 * TAU + d * bell(), b + d * bell(), 0.17 + 0.33 * rng() + pow(rng(), 9));
    }
  }
  // A handful of navigational stars, each with a cooler or warmer companion
  // and a diffuse association. Their bearings stay fixed as the ship rolls.
  for (const [longitude, latitude, size, tone] of [
    [1.21, -0.051, 4.22, 0.19],
    [1.522, 0.094, 3.83, 0.69],
    [1.621, -0.149, 2.14, 0.8],
    [1.266, 0.405, 2.5, 0.25],
    [2.262, 0.468, 3.75, 0.94],
    [1.091, 0.18, 2.56, 0.91],
    [1.489, 0.63, 2.06, 0.17],
    [2.717, 0.4, 4.51, 0.47],
    [1.91, 0.736, 3.92, 0.18],
    [-1.04, 0.42, 4.16, 0.44],
    [-2.19, -0.22, 4.03, 0.95],
    [-0.124, 0.81, 3.65, 0.17],
  ]) {
    add(longitude, latitude, size);
    result[result.length - 1] = tone;
    add(longitude + 0.009, latitude - 0.014, 1.13);
    for (let i = 0; i < 48; i++)
      add(longitude + 0.087 * bell(), latitude + 0.053 * bell(), 0.33 + pow(rng(), 4) * 0.89);
  }
  return new Float32Array(result);
}
