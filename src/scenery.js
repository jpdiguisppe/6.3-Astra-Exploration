function surfaceSiteNames(i) {
  return [
    ["Verdant Crown", "Vine Spire", "Garden of Orbs", "Canopy Walk"],
    ["Glacier Gate", "Polar Beacon", "The Frozen Atlas", "Frost Arcade"],
    ["Cinder Organ", "Flame Tower", "Ember Engine", "Basalt Vaults"],
    ["Spore Cathedral", "Bloom Helix", "Violet Orrery", "Lunar Cloister"],
    ["Sun Dial", "Solar Needle", "The Brass Eye", "Sandstone Court"],
    ["Tidal Spiral", "Coral Beacon", "Pearl Observatory", "Reef Arches"],
  ][i];
}

function createScenery(i, height, sun, R) {
  const { sin, cos, sqrt, min, max, abs, hypot, PI } = Math,
    TAU = 2 * PI;
  let state = 12813 + 2017 * i;
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const vary = (a, b) => a + (b - a) * rand();
  const colors = [
    "16333a 346a62 71b78c 4be1aa dfff95 ffad69",
    "324870 759abc c2e5f6 a4ecff e1ffff 57caff",
    "261d2c 50363e 9b5c45 dc451a ffb531 ff561e",
    "302449 73578f b89cce c076ec 91fcff ff73cc",
    "5b3529 a76239 e7a762 ffc470 fff3bd ffe077",
    "12304b 276482 65bdd4 24dabf a3fcff ff9275",
  ][i]
    .split(" ")
    .map((c) => c.match(/../g).map((v) => parseInt(v, 16) / 255));
  const [dark, rock, pale, bloom, core, accent] = colors;
  const mix = (a, b, t) => [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t);
  const shade = (a, t) => [a[0] * t, a[1] * t, a[2] * t];
  const X = [-6, 5.5, -7, 7, -5, 6][i],
    Z = [-29, -31, -27, -30, -31, -28][i];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (v) => shade(v, 1 / (hypot(...v) || 1));
  const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
  // Every cluster is modelled in a tangent frame, in metres. Projecting each
  // vertex separately lets foundations and contact shadows follow curvature.
  const obstacles = [],
    batches = [],
    spawn = [0, 1, 0],
    names = surfaceSiteNames(i);
  let up = spawn,
    right = [1, 0, 0],
    back = [0, 0, 1],
    first = 0;
  function radial(x, z, elevation) {
    const scale = (R + elevation) / sqrt(R * R + x * x + z * z);
    return [
      (R * up[0] + right[0] * x + back[0] * z) * scale,
      (R * up[1] + right[1] * x + back[1] * z) * scale,
      (R * up[2] + right[2] * x + back[2] * z) * scale,
    ];
  }
  const direction = (x, z) => radial(x, z, 1 - R);
  const at = (x, z, h = 0) => [x, height(direction(x, z)) + h, z];
  const world = (p) => radial(p[0], p[2], p[1]);
  // A conservative lower bound below the deepest terrain basin.
  const inner = R - 16;
  const block = (x, z, r) => {
    if (r > 0.49) obstacles.push({ n: direction(x, z), r });
  };
  function frame(n) {
    if (end / 10 > first) {
      // Measure the actual canopy, spires and overhangs, not just the point
      // on the ground where each cluster was planted.
      let extent = 0,
        peak = R * R;
      for (let j = first * 10; j < end; j += 10) {
        const x = data[j],
          y = data[j + 1],
          z = data[j + 2];
        const dx = x - R * up[0],
          dy = y - R * up[1],
          dz = z - R * up[2];
        extent = max(extent, dx * dx + dy * dy + dz * dz);
        peak = max(peak, x * x + y * y + z * z);
      }
      const bound = sqrt(extent);
      const horizon = Math.acos(inner / sqrt(peak)) + Math.asin(min(1, bound / R));
      batches.push({ n: up, first, count: end / 10 - first, bound, horizon });
    }
    first = end / 10;
    up = n;
    right = norm(cross(up, abs(up[2]) > 0.92 ? [0, 1, 0] : [0, 0, 1]));
    back = cross(right, up);
  }
  let data = new Float32Array(30 * (249000 + Math.ceil((R - 260) * 360))),
    end = 0;
  const landmark = { n: direction(X, Z), name: names[0] };
  const sites = [landmark];
  for (let j = 1; j < 4; j++) {
    const a = [-1, 0.84, 3.06, 5.14][j] + i * 0.49;
    const d = [0, 128 / R, 1.45, 2.59][j];
    const target = [sin(d) * cos(a), cos(d), sin(d) * sin(a)];
    frame(target);
    let best = target,
      cost = Infinity;
    // Place the structure on a nearby shelf, away from cliffs and craters.
    for (let trial = 0; trial < 32; trial++) {
      const distance = 7 * sqrt(trial),
        phase = trial * 2.4;
      const x = distance * cos(phase),
        z = distance * sin(phase);
      const center = direction(x, z),
        level = height(center);
      let rise = 0;
      for (let sample = 0; sample < 16; sample++) {
        const r = sample % 2 ? (j === 3 ? 15 : 10) : 6;
        const n = direction(x + r * cos((sample * PI) / 8), z + r * sin((sample * PI) / 8));
        rise = max(rise, abs(height(n) - level));
      }
      const score = rise + distance * 0.005;
      if (score < cost) {
        best = center;
        cost = score;
      }
    }
    sites.push({ n: best, name: names[j] });
  }
  frame(spawn);
  function vertex(p, c, n, g) {
    if (end + 10 > data.length) {
      const b = new Float32Array(2 * data.length);
      b.set(data);
      data = b;
    }
    for (let k = 0; k < 3; k++) data[end++] = p[k];
    for (let k = 0; k < 3; k++) data[end++] = c[k];
    for (let k = 0; k < 3; k++) data[end++] = n[k];
    data[end++] = g;
  }
  function tri(a, b, c, col, g = 0) {
    a = world(a);
    b = world(b);
    c = world(c);
    const n = norm(cross(sub(b, a), sub(c, a)));
    vertex(a, col, n, g);
    vertex(b, col, n, g);
    vertex(c, col, n, g);
  }
  // Join rings into a tapered solid. Parallel transport keeps curved stems free of twists.
  function tube(path, radii, n, col, g = 0, irregular = 0, upright = false) {
    let prev = null,
      axis;
    const start = rand() * TAU;
    const sides = Array.from({ length: n }, (_, j) => [
      cos(start + (j * TAU) / n),
      sin(start + (j * TAU) / n),
      1 + vary(-irregular, irregular),
    ]);
    for (let k = 0; k < path.length; k++) {
      const p = path[k],
        dir = upright ? [0, 1, 0] : norm(sub(path[min(path.length - 1, k + 1)], path[max(0, k - 1)]));
      if (!axis) axis = abs(dir[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
      const b = norm(cross(axis, dir));
      axis = cross(dir, b);
      const r = radii[k],
        ring = sides.map(([u, v, m]) => p.map((v0, j) => v0 + r * m * (u * axis[j] + v * b[j])));
      if (k) {
        const base = typeof col === "function" ? col(k) : col,
          lit = typeof g === "function" ? g(k) : g;
        for (let j = 0; j < n; j++) {
          const m = (j + 1) % n,
            c = shade(base, vary(0.91, 1.08));
          if (r > 0) tri(prev[j], ring[j], ring[m], c, lit);
          if (radii[k - 1] > 0) tri(prev[j], ring[m], prev[m], c, lit);
        }
      }
      prev = ring;
    }
  }
  function solid(p, scale, rings, n, col, g = 0, tilt = 0, a = 0, rough = 0.1) {
    const pts = rings.map(([y]) => add(p, scale * y * tilt * cos(a), scale * y, scale * y * tilt * sin(a)));
    tube(
      pts,
      rings.map((row) => scale * row[1]),
      n,
      col,
      g,
      rough,
      true,
    );
  }
  const beacons = [];
  function jewel(p, h, r, c, lit = 0.72) {
    if (r > 0.045) beacons.push(...world(p), ...c, r);
    solid(
      p,
      h,
      [
        [-0.55, 0],
        [0.01, r / h],
        [0.18, (r / h) * 0.8],
        [0.55, 0],
      ],
      6,
      c,
      lit,
      0,
      0,
      0,
    );
  }
  function stone(x, z, r, h, large) {
    const top = mix(rock, pale, vary(0.13, 0.7)),
      base = mix(dark, rock, rand() * 0.83);
    const tilt = 0.5 + 0.5 * sin(x * 15 + z * 27);
    const shape = large
      ? [
          [-0.65, 0.95],
          [0.09, 1],
          [0.54 + 0.26 * tilt, 0.64 + 0.22 * tilt],
          [0.85 + 0.14 * tilt, 0.18 + 0.33 * tilt],
          [1.05, 0],
        ]
      : [
          [-0.42, 1],
          [0.64, 0.71],
          [1, 0],
        ];
    solid(
      at(x, z),
      h,
      shape.map(([y, u]) => [y, (u * r) / h]),
      large ? 7 : 5,
      (k) => (k > 2 ? top : base),
      0,
      vary(0, 0.36),
      rand() * TAU,
      0.31,
    );
    if (h > 0.42) block(x, z, r * 0.86);
  }
  function shard(x, z, h, r, a, tilt) {
    const color = mix(pale, bloom, rand()),
      s = r / h;
    solid(
      at(x, z),
      h,
      [
        [-0.35, 1.2 * s],
        [0.24, s],
        [0.82, s * 0.83],
        [1, 0],
      ],
      6,
      (k) => (k === 1 ? rock : k === 2 ? color : mix(color, core, 0.68)),
      (k) => (k === 3 ? 0.38 : 0.07),
      tilt,
      a,
      0.08,
    );
    block(x, z, r);
  }
  function organ(x, z, h, r, large) {
    const s = r / h;
    solid(
      at(x, z),
      h,
      [
        [-0.5, s],
        [0.52, s],
        [0.59, s * 0.95],
        [0.86, s * 0.87],
        [0.876, s * 0.87],
        [0.97, s * 0.87],
        [1, s * 0.75],
        [1, 0],
      ],
      6,
      (k) => [dark, dark, rock, dark, accent, dark, rock, mix(accent, core, 0.38)][k],
      (k) => (k === 4 || k === 7 ? 0.94 : 0),
      0.028,
      0,
      0.035,
    );
    block(x, z, r);
  }
  function mushroom(x, z, h, a, big) {
    const p = at(x, z),
      top = add(p, 0.21 * h * cos(a), h, 0.21 * h * sin(a)),
      r = h * 0.075;
    tube(
      [
        add(p, 0, -r * 2, 0),
        add(p, 0, h * 0.19, 0),
        add(p, -0.048 * h * cos(a), h * 0.54, -0.048 * h * sin(a)),
        top,
      ],
      [r * 2, r * 1.25, r * 0.64, r],
      big ? 9 : 5,
      (k) => mix(rock, pale, k * 0.23),
      0.05,
    );
    solid(
      top,
      h,
      [
        [0, 0],
        [-0.066, 0.25],
        [-0.098, 0.397],
        [-0.073, 0.405],
        [0.026, 0.34],
        [0.129, 0.19],
        [0.162, 0],
      ],
      big ? 17 : 8,
      (k) => [dark, core, bloom, accent, rock, mix(rock, bloom, 0.6), bloom][k],
      (k) => (k < 4 ? 0.75 : 0.06),
      0,
      0,
      0.055,
    );
    if (big) {
      for (let j = 0; j < 16; j++) {
        const theta = (j * TAU) / 16,
          attach = add(top, h * 0.3 * cos(theta), -h * 0.067, h * 0.3 * sin(theta));
        const tip = add(attach, 0, -vary(0.045, 0.23) * h, 0);
        tube([attach, tip], [0.025, 0.016], 3, pale, 0.2);
        jewel(tip, 0.25, 0.075, core);
      }
    }
    block(x, z, r * 1.7);
  }
  function leaf(p, a, h, w, c, k) {
    const path = (y, d) => add(p, d * h * cos(a), y * h, d * h * sin(a)),
      b = path(0.64, 0.35),
      tip = path(k, 0.85);
    const left = add(b, -sin(a) * w, 0, cos(a) * w),
      right = add(b, sin(a) * w, 0, -cos(a) * w),
      mid = add(b, 0, w * 0.54, 0);
    tri(p, mid, left, c, 0.12);
    tri(p, right, mid, shade(c, 0.83), 0.12);
    tri(mid, tip, left, mix(c, core, 0.3), 0.15);
    tri(mid, right, tip, c, 0.16);
  }
  function palm(x, z, h) {
    const p = at(x, z, -0.09);
    for (let j = 0; j < 8; j++)
      leaf(p, j * 2.4, h * vary(0.64, 1.25), h * 0.14, mix(rock, bloom, rand()), vary(0.31, 1.3));
    if (h > 1.35) {
      tube([p, add(p, 0, h * 1.34, 0)], [0.07, 0.025], 4, pale);
      jewel(add(p, 0, h * 1.37, 0), h * 0.24, h * 0.075, accent);
    }
  }
  function coral(x, z, h) {
    const p = at(x, z, -0.11),
      a = rand() * TAU,
      col = rand() < 0.42 ? accent : bloom;
    for (let j = -2; j <= 2; j++) {
      const dx = h * 0.28 * j,
        dy = h * vary(0.53, 1.3);
      const tip = add(p, dx * cos(a), dy, dx * sin(a));
      tube(
        [p, add(p, 0, dy * 0.26, 0), add(tip, 0, -dy * 0.35, 0), tip],
        [h * 0.09, h * 0.066, h * 0.045, h * 0.025],
        5,
        col,
        0.15,
      );
      jewel(tip, h * 0.15, h * 0.057, core);
    }
  }
  const base = at(X, Z),
    P = (x, y, z = 0) => add(base, x, y, z);
  function curve(fn, n, rad, sides, c, g) {
    const path = [],
      r = [];
    for (let j = 0; j <= n; j++) {
      path.push(fn(j / n));
      r.push(rad(j / n));
    }
    tube(path, r, sides, c, g);
  }
  if (i === 0) {
    tube(
      [P(0, -2), P(0, 1.4), P(-1, 3.7), P(0, 7.1), P(1, 9.2)],
      [2.9, 1.6, 1.13, 0.8, 0.24],
      10,
      rock,
      0,
      0.21,
    );
    block(X, Z, 1.8);
    for (let j = 0; j < 12; j++) {
      const a = 2.4 * j,
        r = vary(2.7, 5.4),
        dx = cos(a) * r,
        dz = sin(a) * r;
      const top = P(dx, 7.35 + (3.35 * j) / 12, dz);
      tube([P(-0.7, 4.15 + j / 7), P(dx * 0.6, 5.2 + j / 5, dz * 0.6), top], [0.63, 0.42, 0.16], 7, rock);
      solid(
        top,
        1,
        [
          [-0.61, 0],
          [-0.13, 2.36],
          [0.56, 2.02],
          [1.1, 1.1],
          [1.3, 0],
        ],
        9,
        (k) => (k === 1 ? rock : mix(bloom, core, (j % 4) * 0.14)),
        0.14,
        0,
        0,
        0.29,
      );
      tube([P(0, 2), P(dx * 0.36, 0.6, dz * 0.36), at(X + dx, Z + dz, -0.33)], [0.76, 0.53, 0], 6, rock);
      for (let k = 0; k < 4; k++) {
        const root = add(top, vary(-1, 1), -0.17, vary(-1, 1)),
          tip = add(root, 0, -vary(0.57, 2.63), 0);
        tube([root, tip], [0.037, 0.021], 4, pale, 0.1);
        jewel(tip, 0.54, 0.16, k % 2 ? accent : core, 0.91);
      }
    }
  }
  if (i === 1) {
    for (const side of [-1, 1]) {
      const x = X + side * 5.7;
      for (let j = 0; j < 6; j++)
        shard(
          x + side * rand() * 2,
          Z + vary(-2, 2),
          vary(3, 9),
          vary(0.6, 1.6),
          side > 0 ? 0 : PI,
          vary(0.1, 0.5),
        );
      for (let k = 0; k < 3; k++) {
        const r = 6 - k * 0.98,
          h = 12 - k * 1.19;
        curve(
          (t) => P(side * r * cos((t * PI) / 2), -2 + (h + 2) * sin((t * PI) / 2), k * 0.5),
          10,
          (t) => (1.52 - 0.49 * k) * (1 - 0.61 * t),
          7,
          k === 2 ? core : bloom,
          k === 2 ? 0.76 : 0.18,
        );
      }
      block(x, Z, 2);
    }
    jewel(P(0, 5.4), 4.2, 0.98, core, 0.92);
    for (let j = 0; j < 7; j++)
      jewel(P(1.6 * cos((j * TAU) / 7), 5.4 + 2.84 * sin((j * TAU) / 7)), 0.52, 0.14, bloom, 0.8);
  }
  if (i === 2) {
    for (let k = 0; k < 3; k++)
      for (let j = -4; j <= 4; j++) {
        const dx = j * 1.28 + 0.5 * (k % 2),
          dz = (k - 1) * 1.3 + 0.06 * dx * dx;
        const h = (12 - abs(j) * 1.58) * [0.88, 1, 0.45][k] * vary(0.67, 1.16);
        organ(X + dx, Z + dz, h, 0.85, true);
        if (k === 1) jewel(P(dx, h + 1.52, dz), vary(0.55, 1.5), 0.36, accent, 0.86);
      }
    for (let n = 0; n < 80; n++)
      jewel(P(vary(-6, 6), vary(3, 12), vary(-3, 2)), vary(0.06, 0.25), 0.04, core, 1);
  }
  if (i === 3) {
    mushroom(X, Z, 10.7, 0.6, true);
    mushroom(X - 4, Z + 0.28, 7.6, 3.3, true);
    mushroom(X + 4, Z + 1.8, 5.2, 0.3, true);
    mushroom(X - 2, Z + 4.1, 3.8, 2.7, true);
    for (let j = 0; j < 45; j++) jewel(P(vary(-5, 5), vary(2, 9), vary(-4, 4)), 0.12, 0.055, core, 0.9);
  }
  if (i === 4) {
    for (let k = 0; k < 3; k++) {
      const r = [5.93, 5.13, 3.53][k];
      const Q = (a) => P(r * cos(a), 5.83 + r * sin(a), k === 2 ? 2.7 * cos(a) : 0);
      curve(
        (t) => Q(t * TAU),
        48,
        () => [0.56, 0.088, 0.22][k],
        8,
        [pale, core, bloom][k],
        [0.02, 0.9, 0.28][k],
      );
      if (!k)
        for (let j = 0; j < 24; j++)
          jewel(Q((j * TAU) / 24), 1.48, 0.77, j % 3 === 0 ? core : rock, j % 3 === 0 ? 0.77 : 0.1);
    }
    for (let j = -2; j <= 2; j++) {
      const x = X + 3.28 * j;
      stone(x, Z, 1.6, abs(j) * 1.78 + 1, true);
    }
    jewel(P(0, 5.83), 3.38, 1.31, core, 0.97);
  }
  if (i === 5) {
    const spiral = (t) => {
      const a = t * TAU * 1.72 - PI / 2,
        r = 6.4 - 5.3 * t;
      return P(r * cos(a), 6.12 + r * sin(a), t * 3);
    };
    curve(
      spiral,
      86,
      (t) => 1.4 - t * 1.23,
      9,
      (k) => (k % 4 === 0 ? core : bloom),
      (k) => (k % 4 === 0 ? 0.75 : 0.09),
    );
    for (let j = 1; j < 34; j++) {
      const t = j / 34,
        a = t * TAU * 1.72 - PI / 2,
        p = spiral(t),
        l = (1.1 - t) * vary(1.5, 2.42);
      const tip = add(p, cos(a) * l, sin(a) * l, 0.56 * l);
      tube([p, tip], [0.36, 0.035], 6, pale, 0.22);
      jewel(tip, 0.34, 0.156, accent, 0.73);
    }
    block(X, Z, 2);
    for (let j = 0; j < 8; j++) coral(X + vary(-5, 5), Z + vary(-2, 2), vary(0.79, 3.2));
  }
  function feature(x, z, s) {
    if (i === 0) palm(x, z, s);
    if (i === 1)
      for (let n = 0; n < 3; n++)
        shard(x + rand() * s * 0.4, z + rand() * s * 0.4, s * vary(0.51, 1.4), s * 0.21, n * 2.1, 0.39);
    if (i === 2) organ(x, z, s, s * 0.34, false);
    if (i === 3) mushroom(x, z, s, rand() * TAU, false);
    if (i === 4) stone(x, z, 0.54 * s, 1.22 * s, true);
    if (i === 5) coral(x, z, s);
  }
  // Keep the descent site clear while framing the first sightline.
  for (const side of [-1, 1]) {
    feature(side * 5.46, -7.68, side < 0 ? 1.74 : 1.24);
    stone(side * 4.11, -5.82, 0.73, 0.56, true);
    feature(side * 7.76, -15.69, 2.48);
  }
  for (let j = 0; j < 158; j++) {
    const a = rand() * TAU,
      r = vary(6.4, 47),
      x = r * cos(a),
      z = r * sin(a);
    if (hypot(x - X, z - Z) < 12 || (z < 0 && abs(x) < 0.31 * -z + 2)) continue;
    const s = vary(0.36, 1.3) * min(2.65, r * 0.09);
    if (j % 5 === 0) feature(x, z, s);
    else stone(x, z, s * 0.54, s * vary(0.28, 1.1), j % 4 === 0);
  }

  // A beacon with intertwined ribs. Each rib starts at the actual terrain
  // height below it. The glowing lantern hangs above the accessible centre.
  frame(sites[1].n);
  const point = (a, r, y) => [cos(a) * r, y, sin(a) * r];
  const beaconTop = height(up) + 18;
  const arms = 3 + (i % 3);
  for (let k = 0; k < arms; k++) {
    const a = (k * TAU) / arms,
      x = cos(a) * 5,
      z = sin(a) * 5;
    const bottom = at(x, z, -1.5)[1];
    const helix = (t, offset) =>
      point(a + t * 3.27, 5 - 3.7 * sin(t * 2.6) + offset, bottom + (beaconTop - bottom) * t);
    curve(
      (t) => helix(t, 0),
      25,
      (t) => 1.26 - 0.78 * t,
      7,
      rock,
      0.08,
    );
    curve(
      (t) => helix(t, 1.24 - 0.78 * t),
      25,
      () => 0.108,
      5,
      accent,
      0.93,
    );
    jewel(helix(1, 0), 2.65, 0.63, core, 0.85);
    block(x, z, 1.32);
  }
  jewel([0, beaconTop + 0.74, 0], 6.4, 1.47, core, 0.98);
  for (const y of [14.7, 16.4]) {
    curve(
      (t) => point(t * TAU, 3.2, beaconTop - 18 + y),
      32,
      () => 0.17,
      6,
      bloom,
      0.72,
    );
  }

  // Crossed axes and a suspended sphere in an open, four-legged observatory.
  frame(sites[2].n);
  const observatory = height(up) + 9.6;
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) * PI) / 2,
      x = 6.8 * cos(a),
      z = 6.8 * sin(a);
    const foot = at(x, z, -1),
      elbow = point(a, 5.7, observatory * 0.5 + foot[1] * 0.5);
    tube([foot, elbow, point(a, 4.2, observatory - 5.3)], [1.23, 0.62, 0.37], 8, rock);
    block(x, z, 1.1);
  }
  curve(
    (t) => point(t * TAU, 4.2, observatory - 5.3),
    48,
    () => 0.38,
    8,
    pale,
    0.14,
  );
  for (let k = 0; k < 3; k++) {
    const a = k * 1.92,
      tilt = k === 2 ? 0.33 : 1.25;
    const hoop = (t) => {
      const r = 7 - k * 1.31,
        u = r * cos(t * TAU),
        v = r * sin(t * TAU);
      return [
        u * cos(a) - v * cos(tilt) * sin(a),
        observatory + v * sin(tilt),
        u * sin(a) + v * cos(tilt) * cos(a),
      ];
    };
    curve(hoop, 48, () => (k === 0 ? 0.43 : 0.23), 6, [pale, accent, bloom][k], k * 0.33);
    for (let j = 0; j < 12; j++) {
      jewel(hoop(j / 12), j % 3 ? 0.76 : 2.36, j % 3 ? 0.38 : 0.84, j % 3 ? core : accent);
    }
  }
  const globe = [];
  for (let j = 0; j <= 12; j++) globe.push([-cos((j * PI) / 12), sin((j * PI) / 12)]);
  solid([0, observatory, 0], 2.86, globe, 18, (k) => (k % 3 ? bloom : core), 0.69, 0, 0, 0);

  // The far-side vaults form a walkable, double-ended processional arcade.
  frame(sites[3].n);
  let last = null;
  for (let row = -3; row <= 3; row++) {
    const z = 4.4 * row,
      span = 4.1 + 0.7 * abs(row),
      top = at(0, z, 16 - abs(row) * 2.26);
    for (const sign of [-1, 1]) {
      const x = span * sign,
        y = at(x, z, -1.43)[1];
      const arch = (t) => [x * cos((t * PI) / 2), y + (top[1] - y) * sin((t * PI) / 2), z];
      curve(
        arch,
        12,
        (t) => 1.11 - 0.5 * t,
        7,
        (k) => (k % 4 ? rock : pale),
        0.04,
      );
      curve(
        (t) => add(arch(t), 0, 0, 0.98 - 0.5 * t),
        12,
        () => 0.104,
        5,
        bloom,
        0.8,
      );
      block(x, z, 1.13);
    }
    if (last) tube([last, top], [0.37, 0.37], 7, pale);
    last = top;
    jewel(add(top, 0, -1.7, 0), 3.6, 0.88, row % 2 ? core : accent, 0.92);
  }

  // Compact variants keep density high outside the landing zone. A roughly
  // equal-area Fibonacci distribution avoids seams and polar clustering.
  function outcrop(x, z, s, kind) {
    const p = at(x, z),
      a = rand() * TAU,
      c = mix(pale, bloom, rand());
    if (!kind) {
      const r = 0.64 * s;
      solid(
        p,
        s,
        [
          [-0.71, 0.77],
          [0.41, 0.69],
          [0.89, 0.33],
          [1, 0],
        ],
        5,
        (k) => (k < 2 ? dark : mix(rock, pale, 0.32)),
        0,
        0.15,
        a,
        0.26,
      );
      block(x, z, r);
    } else if (i === 0) {
      for (let j = 0; j < 5; j++) leaf(p, a + j * 2.4, s, 0.19 * s, c, vary(0.38, 1.14));
      tube([p, add(p, 0, s, 0)], [0.088, 0.03], 3, pale);
      if (s > 2)
        solid(
          add(p, 0, s, 0),
          s,
          [
            [0, 0],
            [0.18, 0.13],
            [0.39, 0],
          ],
          4,
          core,
          0.8,
        );
    } else if (i === 1) {
      solid(
        p,
        s,
        [
          [-0.4, 0.31],
          [0.72, 0.24],
          [1, 0],
        ],
        6,
        (k) => (k === 1 ? c : core),
        0.29,
        0.18,
        a,
        0.14,
      );
      block(x, z, 0.3 * s);
    } else if (i === 2 || i === 4) {
      solid(
        p,
        s,
        [
          [-0.42, 0.5],
          [0.73, 0.37],
          [0.79, 0.36],
          [0.99, 0.32],
          [1, 0],
        ],
        5,
        (k) => (k === 2 ? accent : k === 4 ? pale : rock),
        (k) => (k === 2 ? 0.88 : 0),
        0.055,
        a,
      );
      block(x, z, s * 0.45);
    } else if (i === 3) {
      tube([add(p, 0, -0.36, 0), add(p, 0, s, 0)], [0.16 * s, 0.069 * s], 5, c);
      solid(
        add(p, 0, s, 0),
        s,
        [
          [0, 0],
          [-0.1, 0.47],
          [0.1, 0.28],
          [0.18, 0],
        ],
        6,
        (k) => (k === 1 ? core : bloom),
        (k) => (k === 1 ? 0.8 : 0.19),
      );
      block(x, z, s * 0.15);
    } else {
      for (let j = -1; j <= 1; j++) {
        const tip = add(p, s * 0.4 * j * cos(a), s * vary(0.54, 1.2), s * 0.4 * j * sin(a));
        tube(
          [p, tip, add(tip, 0, 0.23 * s, 0)],
          [0.1 * s, 0.074 * s, 0],
          3,
          (k) => (k === 2 ? core : j ? c : accent),
          0.41,
        );
      }
    }
  }
  const count = Math.round(2400 + (R - 260) * 3.6),
    clusters = [];
  const exclusion = [spawn, ...sites.map((site) => site.n)];
  for (let j = 0; j < count; j++) {
    const y = 1 - (2 * j + 1) / count,
      r = sqrt(1 - y * y);
    const a = j * 2.39996322973 + vary(-0.017, 0.017);
    const n = [r * cos(a), y, r * sin(a)];
    if (exclusion.some((v, k) => R * hypot(n[0] - v[0], n[1] - v[1], n[2] - v[2]) < (k ? 24 : 48))) continue;
    const key = Math.floor(n[0] * 6) + Math.floor(n[1] * 6) * 16 + Math.floor(n[2] * 6) * 256;
    clusters.push({ n, key, lush: sin(a * 4 + 7 * y) > -0.18 });
  }
  clusters.sort((a, b) => a.key - b.key);
  for (const { n, lush } of clusters) {
    frame(n);
    const size = vary(0.74, 3.2) * (rand() < 0.09 ? 1.92 : 1);
    outcrop(0, 0, size, rand() < (lush ? 0.84 : 0.21));
    for (let k = 0; k < 4; k++) {
      const theta = rand() * TAU,
        d = vary(1.6, 10.5);
      const x = d * cos(theta),
        z = d * sin(theta),
        s = vary(0.17, 0.72);
      if (k === 0 && lush) outcrop(x, z, vary(0.66, 2), 1);
      else {
        const p = at(x, z);
        solid(
          p,
          s,
          [
            [-0.48, 0.77],
            [0.54, 0.67],
            [0.91, 0],
          ],
          3,
          k % 2 ? rock : dark,
          0,
          0.31,
          theta,
          0.25,
        );
      }
    }
  }
  frame(spawn);
  // Branching profiles and overhangs make the larger silhouettes read from
  // both the quick landing sites and a flyby. Reserve the central sightline.
  function crest(x, z, h, angle, large) {
    const foot = at(x, z);
    const Q = (u, y, v = 0) =>
      add(foot, h * (u * cos(angle) - v * sin(angle)), h * y, h * (v * cos(angle) + u * sin(angle)));
    const ribs = large ? 10 : 6;
    const baseSize = [0.05, 0.092, 0.117, 0.048, 0.159, 0.058][i];
    const radius = baseSize * h;
    if (i === 0) {
      // Umbrella groves with layered crowns, fruit and hanging runners.
      tube(
        [Q(0, -0.28), Q(0, 0.18), Q(0.04, 0.52), Q(-0.045, 0.82), Q(0, 1.05)],
        [radius * 1.52, radius, radius * 0.76, radius * 0.48, 0],
        7,
        dark,
        0,
        0.22,
      );
      for (let j = 0; j < ribs; j++) {
        const a = 2.4 * j;
        const branch = Q(0.27 * cos(a), 0.7 + (0.33 * j) / ribs, 0.27 * sin(a));
        tube(
          [Q(0, 0.45 + (0.38 * j) / ribs), Q(0.14 * cos(a), 0.54 + (0.36 * j) / ribs, 0.14 * sin(a)), branch],
          [0.031 * h, 0.02 * h, 0.014 * h],
          4,
          rock,
        );
        const col = mix(bloom, core, vary(0.12, 0.87));
        solid(
          branch,
          h,
          [
            [-0.066, 0],
            [-0.013, 0.175],
            [0.04, 0.167],
            [0.116, 0],
          ],
          6,
          (k) => (k === 1 ? rock : col),
          0.14,
          0,
          0,
          0.19,
        );
        const tip = add(branch, 0, -vary(0.13, 0.4) * h, 0);
        tube([branch, tip], [0.046, 0.016], 3, rock);
        jewel(tip, 0.51, 0.116, accent);
      }
    } else if (i === 1) {
      for (let j = -2; j <= 2; j++) {
        const l = h * (1 - 0.29 * abs(j)) * vary(0.89, 1.15);
        const v = Q(0.064 * j, -0.04);
        solid(
          v,
          l,
          [
            [-0.32, 0.091],
            [0.12, 0.083],
            [0.73, 0.07],
            [0.755, 0.071],
            [0.88, 0.06],
            [1, 0],
          ],
          6,
          (k) => [rock, rock, pale, core, bloom, core][k],
          (k) => (k === 3 ? 0.8 : k === 5 ? 0.45 : 0.12),
          0.2 * j,
          angle,
          0.05,
        );
      }
    } else if (i === 2) {
      for (let j = -2; j <= 2; j++) {
        const l = h * (1 - 0.21 * abs(j)) * vary(0.89, 1.1);
        solid(
          Q(0.102 * j, -0.03),
          l,
          [
            [-0.37, 0.13],
            [0.18, 0.097],
            [0.78, 0.076],
            [0.805, 0.079],
            [0.96, 0.078],
            [0.98, 0],
          ],
          6,
          (k) => [rock, dark, rock, accent, dark, core][k],
          (k) => (k === 3 ? 0.92 : k === 5 ? 0.84 : 0),
          0.035 * j,
          angle,
          0.05,
        );
      }
    } else if (i === 3) {
      // Lantern fungi. The canopy catches a second, inverted band of sky.
      tube(
        [Q(0, -0.24), Q(0, 0.14), Q(-0.075, 0.53), Q(0.026, 0.764), Q(0.064, 0.9)],
        [0.13 * h, 0.05 * h, 0.04 * h, 0.045 * h, 0.08 * h],
        7,
        rock,
        0.05,
      );
      solid(
        Q(0.064, 0.9),
        h,
        [
          [0.0, 0],
          [-0.09, 0.3],
          [-0.086, 0.33],
          [0.08, 0.21],
          [0.16, 0.11],
          [0.19, 0],
        ],
        13,
        (k) => [rock, core, accent, rock, bloom, accent][k],
        (k) => (k <= 2 ? 0.89 : 0.04),
        0,
        0,
        0.078,
      );
      for (let j = 0; j < ribs; j++) {
        const a = 2.4 * j;
        const top = Q(0.06 + 0.253 * cos(a), 0.865, 0.253 * sin(a));
        const tip = add(top, 0, -vary(0.12, 0.45) * h, 0);
        tube([top, tip], [0.043, 0.02], 3, pale, 0.12);
        jewel(tip, 0.72, 0.153, j % 2 ? core : accent);
      }
    } else if (i === 4) {
      const mesa = [
        [-0.32, 0.26],
        [0.14, 0.18],
        [0.35, 0.14],
        [0.37, 0.15],
        [0.41, 0.11],
        [0.6, 0.087],
        [0.77, 0.143],
        [0.79, 0.137],
        [0.82, 0.177],
        [0.975, 0.198],
        [1, 0],
      ];
      solid(
        foot,
        h,
        mesa,
        9,
        (k) => [dark, rock, dark, rock, pale, rock, pale, accent, rock, rock, pale][k],
        (k) => (k === 7 ? 0.4 : 0),
        0.1,
        angle,
        0.24,
      );
      if (large)
        for (let j = -1; j <= 1; j++) {
          solid(
            Q(0.073 * j, 0.92),
            h,
            [
              [0, 0.038],
              [0.19, 0.028],
              [0.24, 0],
            ],
            5,
            rock,
          );
        }
    } else {
      for (let j = 0; j < 5; j++) {
        const dir = j * 2.4,
          l = vary(0.13, 0.32);
        const p = Q(cos(dir) * l, 0.47 + 0.074 * j, sin(dir) * l);
        tube(
          [Q(0, -0.18), Q(0, 0.26), add(p, 0, -0.19 * h, 0), p],
          [0.076 * h, 0.044 * h, 0.028 * h, 0.019 * h],
          6,
          j % 2 ? accent : bloom,
          0.11,
        );
        for (let k = -1; k <= 1; k++) {
          const tip = add(p, k * 0.07 * h, (0.19 - 0.05 * abs(k)) * h, 0.051 * h * k);
          tube([p, tip], [0.022 * h, 0.009 * h], 4, j % 2 ? accent : bloom, 0.18);
          jewel(tip, 0.64, 0.19, core);
        }
      }
    }
    block(x, z, radius);
  }
  for (const side of [-1, 1]) {
    const count = [10, 11, 13, 7, 6, 9][i];
    for (let j = 0; j < count; j++) {
      const x = side * (24 + 16 * rand() + j * 2.2),
        z = -19 - 46 * rand();
      const h = (j === 0 ? 19 : vary(6.5, 18.5)) * (i === 4 ? 1.12 : 1);
      crest(x, z, h, vary(-0.5, 0.5), true);
    }
  }
  for (let j = 0; j < clusters.length; j += 19) {
    frame(clusters[j].n);
    crest(0, 0, vary(6, 17), TAU * rand(), false);
  }
  // Suspended details never obstruct the walking routes. The first monument
  // on each planet has its own construction and material vocabulary.
  frame(spawn);
  if (i === 0) {
    for (let j = 0; j < 360; j++) {
      const a = j * 2.4,
        r = vary(0.2, 7.55),
        h = 12.25 - 0.067 * r * r + vary(-0.66, 0.64);
      const col = mix(bloom, core, vary(0.04, 0.76));
      const branch = P(cos(a) * r, h, sin(a) * r);
      const twig = P(cos(a) * r * 0.83, h - 1.14, sin(a) * r * 0.83);
      tube([twig, branch], [0.076, 0.021], 3, rock);
      for (let k = 0; k < 5; k++)
        leaf(branch, a + k * 1.26, vary(0.41, 1.17), vary(0.19, 0.39), col, vary(-0.35, 0.96));
      if (j % 3 === 0) {
        const tip = add(branch, 0, -vary(2, 5.2), 0);
        tube([branch, tip], [0.027, 0.016], 3, pale);
        jewel(tip, vary(0.19, 0.7), 0.11, accent, 0.85);
      }
    }
  } else if (i === 1) {
    for (const side of [-1, 1])
      for (let j = 0; j < 22; j++) {
        const a = (j * PI) / 44;
        const r = 5.84 + 0.91 * rand(),
          h = 12.25 * sin(a);
        const br = P(side * r * cos(a), h);
        const tip = add(br, side * 1.83 * cos(a), 1.75 * sin(a) + vary(0.15, 1.73), vary(-0.63, 0.55));
        tube([br, tip], [0.49, 0], 5, mix(core, pale, rand()), 0.43);
        if (j >= 5 && j <= 17)
          tube([br, add(br, -side * 1.16, -vary(1.35, 3.86), 1.35)], [0.27, 0], 4, bloom, 0.36);
      }
  } else if (i === 2) {
    for (let j = 0; j < 3; j++) {
      curve(
        (t) => P((7.2 - 0.48 * j) * cos(t * PI), 4 + j * 1.15 + 9.1 * sin(t * PI), -3.44 + 0.55 * j),
        40,
        () => 0.19,
        6,
        j === 1 ? core : accent,
        0.93,
      );
    }
    for (let j = 0; j < 23; j++) {
      const a = ((j + 0.5) * PI) / 23;
      const p = P(7.6 * cos(a), 6.38 + 9.4 * sin(a), -3);
      jewel(p, 2.56 * sin(a), 0.29, mix(core, accent, rand()), 0.95);
    }
  } else if (i === 3) {
    for (let j = 0; j < 4; j++) {
      curve(
        (t) => P(7 * cos(t * TAU), 9 + j * 0.85 + 1.36 * sin(t * TAU + j), 6.86 * sin(t * TAU)),
        54,
        () => 0.039,
        4,
        j % 2 ? accent : core,
        0.93,
      );
    }
    for (let j = 0; j < 87; j++) {
      const a = j * 2.4;
      const p = P(6.94 * cos(a), 9 + 2.8 * rand() + 1.36 * sin(a), 6.94 * sin(a));
      jewel(p, vary(0.26, 1.64), 0.097, j % 2 ? accent : core);
    }
  } else if (i === 4) {
    for (let j = 0; j < 72; j++) {
      const a = (TAU * j) / 72;
      const end = j % 6 === 0 ? 10.41 : j % 3 === 0 ? 8.65 : 7.21;
      const p = P(cos(a) * 6.36, 5.8 + 6.36 * sin(a), -0.57);
      tube(
        [p, P(end * cos(a), 5.8 + end * sin(a), -0.4)],
        [0.216, 0],
        4,
        j % 3 === 0 ? core : pale,
        j % 3 === 0 ? 0.76 : 0.12,
      );
    }
  } else {
    for (let j = 0; j < 7; j++) {
      const a = (TAU * j) / 7;
      curve(
        (t) =>
          P((7.33 - 2 * t) * cos(a + 1.31 * t), 6.1 + (7.33 - 2 * t) * sin(a + 1.31 * t), -1.36 + 1.57 * t),
        23,
        (t) => 0.26 * (1 - t),
        6,
        j % 2 ? core : accent,
        0.54,
      );
    }
  }
  frame(spawn);
  const vs = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 tint;
layout(location=2) in vec3 normal;
layout(location=3) in float energy;
uniform mat4 vp;
out vec3 albedo,world,N;
out float light;
void main(){
  albedo=tint;
  light=energy;
  N=normal;
  world=pos;
  gl_Position=vp*vec4(pos,1.);
}`;
  const fs = `#version 300 es
#define WORLD ${i}
precision highp float;
uniform vec3 sun,eye,fog;
uniform float time;
uniform sampler2D stone;
${surfaceAirGLSL}
in vec3 albedo,world,N;
in float light;
out vec4 frag;
void main(){
  vec3 v=eye-world;
  float d=length(v);
  v/=max(.001,d);
  vec3 zenith=normalize(world);
  vec3 n=N*inversesqrt(max(1.e-6,dot(N,N)));
  n*=dot(n,v)<0.?-1.:1.;
  float air=surfaceHaze(d,dot(zenith,v));
  float day=smoothstep(-.1,.19,dot(zenith,sun));
  float direct=max(0.,dot(n,sun))*day;
  float hemi=.31+.32*(.5+.5*dot(n,zenith));
  float rim=pow(1.-clamp(dot(n,v),0.,1.),2.1);
  float h=length(world)-${R.toFixed(1)};
  // Triplanar veins follow the geometry across branch and facet seams.
  vec3 w=n*n;
  vec3 q=world*.079;
  vec4 coarse=texture(stone,q.yz)*w.x+texture(stone,q.zx)*w.y+texture(stone,q.xy)*w.z;
  q=q*5.29+.014*coarse.grr;
  vec4 detail=texture(stone,q.yz)*w.x+texture(stone,q.zx)*w.y+texture(stone,q.xy)*w.z;
  float band=h+coarse.r*.4+detail.r*.14;
  float veins=1.-smoothstep(.012,.11,coarse.g);
  float marks=1.-smoothstep(.01,.21,detail.g);
  float strata=sin(19.*band)*.5+.5;
  float gloss=pow(max(0.,dot(n,normalize(v+sun))),22.);
  vec3 base=albedo;
  float gleam=.07;
  vec3 glow=vec3(.0);
  #if WORLD==0
    float green=smoothstep(.24,.66,base.g);
    base=mix(base*vec3(.69,.76,.95),base*vec3(1.06,1.03,.82),green);
    glow=vec3(.64,.79,.15)*green*(.31*rim+.17*veins+marks*.28);
    glow+=vec3(.14,.34,.03)*smoothstep(.47,.63,coarse.r)*green;
    base*=.94+.33*detail.r-.25*veins;
  #elif WORLD==1
    // Cold internal glints on the walls of the crystals.
    float ice=smoothstep(.41,.83,base.b);
    float facets=pow(max(0.,dot(n,normalize(vec3(.18,.96,.41)))),9.);
    base*=vec3(.53,.79,1.16);
    base*=.82+coarse.g*.36;
    glow+=vec3(.49,.89,1.)*ice*(.44*rim+.33*abs(dot(n,sun))+
       .116*veins+.22*facets+.094*marks);
    gleam=.92;
  #elif WORLD==2
    float cracks=veins*smoothstep(.36,.69,detail.r);
    base*=.73+.56*strata*marks;
    glow+=vec3(.91,.13,.032)*(.43*cracks+.27*rim+.11*strata*marks);
    gleam=.36;
  #elif WORLD==3
    base*=vec3(.91,.68,1.064);
    glow+=vec3(.17,.69,.96)*(.125*veins+.43*rim);
    glow+=vec3(1.,.31,.81)*smoothstep(.38,.64,base.b)*(.37*marks+.31*rim);
    glow+=vec3(.39,.64,1.)*smoothstep(.62,.87,detail.b);
  #elif WORLD==4
    float stripe=smoothstep(.094,.93,strata+.43*sin(3.4*band)+.37*coarse.r);
    base*=.76+.116*stripe-.19*veins+.22*coarse.r;
    glow+=vec3(1.,.64,.27)*(.339*rim+.043*stripe+.09*veins*marks);
    gleam=.52;
  #else
    float coral=smoothstep(.18,.53,base.g);
    base*=.77+.3*coarse.g;
    glow+=vec3(.06,.68,.99)*(.51*rim+.118*veins+.19*marks*coral);
    glow+=vec3(.1,.64,.64)*coral*(.29+.16*sin(band*8.+time*.84));
    gleam=.74;
  #endif
  base*=.69+.31*coarse.r+.26*detail.r;
  vec3 sky=mix(fog,vec3(.51,.69,.99),.56);
  vec3 lit=base*((sky+vec3(.18,.22,.1))*hemi+vec3(.99,.82,.63)*direct);
  lit=(lit+glow+vec3(gleam*gloss)+fog*rim*.16)*(.38+.62*day);
  float power=.91+.09*sin(2.75*time+band*.97);
  lit=mix(lit,albedo*power*1.26+glow*.41+vec3(.057),min(.98,light));
  float facing=pow(clamp(-dot(v,sun),0.,1.),8.);
  vec3 haze=mix(fog,vec3(1.,.811,.644),.45*facing);
  lit+=vec3(.96,.71,.49)*rim*pow(facing,2.)*.28;
  frag=vec4(mix(lit,haze,air),1.);
}`;
  const centres = sites.flatMap((site) => shade(site.n, R + height(site.n)));
  const air = airborneLife(i, centres, beacons, accent);
  const mesh = data.subarray(0, end);
  data = null;
  let vao, buffer, program, uniform;
  // One orthographic depth pass gives even tiny props a legible shadow.
  // Quantize its origin in light-space texels to keep edges still as we walk.
  let shadeTexture, shadePass, shadeBuffer, shadeLocation;
  const lightFrame = new Float32Array(16);
  let shadowSize = 0;
  function cast(gl, view) {
    const oldVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    if (!program) prepare(gl);
    if (!shadePass) {
      shadowSize = Math.min(1536, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      shadePass = groundProgram(
        gl,
        `#version 300 es
        layout(location=0) in vec3 pos;
        uniform mat4 lightSpace;
        void main(){
          gl_Position = lightSpace * vec4(pos,1.);
        }`,
        `#version 300 es
        precision highp float;
        void main(){}`,
      );
      shadeLocation = gl.getUniformLocation(shadePass, "lightSpace");
      shadeTexture = gl.createTexture();
      const previous = gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.bindTexture(gl.TEXTURE_2D, shadeTexture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, previous);
      const oldFBO = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      shadeBuffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shadeBuffer);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadeTexture, 0);
      gl.drawBuffers([gl.NONE]);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, oldFBO);
    }
    gl.bindVertexArray(oldVAO);
    if (view.altitude < 70) {
      const w = 56,
        r = norm(view.eye),
        axis = norm(cross(view.sun, r)),
        t = cross(view.sun, axis);
      const origin = sub(view.eye, shade(r, view.altitude));
      for (let j = 0; j < 3; j++) {
        lightFrame[j * 4] = axis[j] / w;
        lightFrame[j * 4 + 1] = t[j] / w;
        lightFrame[j * 4 + 2] = -view.sun[j] / 165;
      }
      for (let j = 0; j < 3; j++) {
        let d = -lightFrame[j] * origin[0] - lightFrame[j + 4] * origin[1] - lightFrame[j + 8] * origin[2];
        if (j < 2) d = (Math.round(d * shadowSize * 0.5) * 2) / shadowSize;
        lightFrame[12 + j] = d;
      }
      lightFrame[15] = 1;
      const oldFBO = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      const oldView = gl.getParameter(gl.VIEWPORT);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shadeBuffer);
      gl.viewport(0, 0, shadowSize, shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadePass);
      gl.bindVertexArray(vao);
      gl.uniformMatrix4fv(shadeLocation, false, lightFrame);
      drawBatches(gl, surfaceVisibility({ eye: view.eye, vp: lightFrame }, R, inner));
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, oldFBO);
      gl.viewport(...oldView);
      gl.bindVertexArray(oldVAO);
    }
    return { lightFrame, shadeTexture };
  }
  function prepare(gl) {
    const binding = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    program = groundProgram(gl, vs, fs);
    uniform = {};
    for (const key of ["vp", "sun", "eye", "fog", "time", "clearance", "stone"])
      uniform[key] = gl.getUniformLocation(program, key);
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    for (let k = 0; k < 4; k++) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, k === 3 ? 1 : 3, gl.FLOAT, false, 40, k * 12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, binding);
  }
  function drawBatches(gl, visible) {
    let start = 0,
      count = 0;
    for (const b of batches) {
      if (visible(b.n, b.horizon, b.bound)) {
        if (!count) start = b.first;
        count += b.count;
      } else if (count) {
        gl.drawArrays(gl.TRIANGLES, start, count);
        count = 0;
      }
    }
    if (count) gl.drawArrays(gl.TRIANGLES, start, count);
  }
  function draw(gl, view) {
    const previous = gl.getParameter(gl.CURRENT_PROGRAM),
      old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    if (!program) {
      prepare(gl);
    }
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    const oldUnit = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const oldStone = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, view.rockTexture);
    gl.uniform1i(uniform.stone, 0);
    gl.uniformMatrix4fv(uniform.vp, false, view.vp);
    for (const key of ["sun", "eye", "fog"]) gl.uniform3fv(uniform[key], view[key]);
    gl.uniform1f(uniform.time, view.time);
    gl.uniform1f(uniform.clearance, view.altitude ?? 0);
    // Sorted clusters let neighbouring draws share a contiguous vertex range.
    const visible = surfaceVisibility(view, R, inner);
    drawBatches(gl, visible);
    air.render(gl, view);
    gl.bindTexture(gl.TEXTURE_2D, oldStone);
    gl.activeTexture(oldUnit);
    gl.bindVertexArray(old);
    gl.useProgram(previous);
  }
  function dispose(gl) {
    air.dispose(gl);
    if (shadePass) {
      gl.deleteProgram(shadePass);
      gl.deleteFramebuffer(shadeBuffer);
      gl.deleteTexture(shadeTexture);
      shadePass = shadeBuffer = shadeTexture = null;
    }
    if (program) gl.deleteProgram(program);
    if (vao) gl.deleteVertexArray(vao);
    if (buffer) gl.deleteBuffer(buffer);
    program = vao = buffer = null;
  }
  return { draw, cast, dispose, landmark, sites, obstacles, mesh, batches };
}

// Flocks circle the local landmarks and a few remote groves. Wings and
// streamers are a continuous surface deformed by a travelling wave.
function airborneLife(i, centres, beacons, accent) {
  const vertex = `#version 300 es
    precision highp float;
    uniform mat4 vp;
    uniform vec3 eye,fog;
    uniform vec3 centre[4];
    uniform float time;
    uniform vec3 accent;
    out vec3 wing;
    void main(){
      int group=gl_InstanceID/8;
      float j=float(gl_InstanceID%8);
      float s=fract(j*.6827+float(group)*.423);
      vec3 origin=centre[group];
      vec3 up=normalize(origin);
      vec3 a=normalize(cross(abs(up.x)>.91?vec3(0,0,1):vec3(1,0,0),up));
      vec3 b=cross(a,up);
      float t=time*.236+j*.14+1.67+float(group);
      vec3 outward=cos(t)*a+sin(t)*b;
      vec3 tangent=cos(t)*b-sin(t)*a;
      float wave=3.77*time+8.*s;
      vec3 pos=origin+(14.+s*8.)*outward+(14.33+6.8*s+1.93*cos(t*3.1)+.33*sin(wave))*up;
      float side=gl_VertexID<72?-1.:1.;
      int point=gl_VertexID%6;
      float u=(float((gl_VertexID%72)/6)+(point==0||point==1||point==4?0.:1.))/12.;
      float trailing=point==1||point==4||point==5?1.:0.;
      float curve=.39*u*sin(wave-1.72*u)+.063*sin(wave+3.*u)+.18*u*side;
      float v=.367-.614*u*u;
      v-=trailing*(.64*(1.-u)+.79*exp(-19.*u));
      vec3 fin=outward*side*u+up*curve+tangent*v;
      vec3 world=pos+mix(1.03,2.52,s)*fin;
      gl_Position=vp*vec4(world,1.);
      float haze=smoothstep(25.,181.,distance(eye,world));
      vec3 back=mix(vec3(.024,.051,.088),accent*.61,u*u);
      vec3 edge=mix(accent,vec3(1.),.25);
      wing=mix(mix(back,edge,trailing*(.33+.5*u)),fog,haze);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 wing;
    out vec4 frag;
    void main(){frag=vec4(wing,1.);}`;
  const dust = `#version 300 es
    #define WORLD ${i}
    precision highp float;
    uniform mat4 vp;
    uniform vec3 eye;
    uniform float scale,time;
    uniform highp int sparks;
    layout(location=0) in vec3 pos;
    layout(location=1) in vec4 hue;
    out vec4 pigment;
    float hash(float x){return fract(sin(x*.0825238)*1732.918);}
    void main(){
      float id=float(gl_VertexID);
      float seed=hash(id+177.);
      vec3 particle;
      float size;
      if(sparks==1){
        vec3 diff=pos-eye;
        float d=max(.01,length(diff));
        particle=pos-diff*min(.4,hue.w/d*1.23);
        pigment=vec4(hue.xyz,.41+.08*sin(time*3.+seed*26.));
        size=max(.32,hue.w)*9.;
        pigment.a*=smoothstep(.2,1.7,d)*(1.-smoothstep(74.,187.,d));
      }else{
        vec3 up=normalize(eye);
        vec3 wind=normalize(cross(abs(up.z)>.91?vec3(1,0,0):vec3(0,0,1),up));
        vec3 seedPos=36.*vec3(hash(id),hash(id+77.),hash(id+38.));
        float wobble=sin(time*.8+seed*35.);
        #if WORLD==1
          vec3 drift=wind*(time*.86+1.14*wobble)-up*(time*(.79+seed*.74));
          pigment=vec4(.73,.92,1.,.84);
          size=.107;
        #elif WORLD==2
          vec3 drift=wind*(.56*time+.53*wobble)+up*(time*(.67+1.33*seed));
          pigment=vec4(1.32,.49,.06,.86);
          size=.153;
        #elif WORLD==4
          vec3 drift=wind*(time*3.8)+up*.8*wobble;
          pigment=vec4(1.,.64,.325,.69);
          size=.116;
        #else
          vec3 drift=wind*(time*.46+wobble*.71)+up*(time*.3+.74*wobble);
          #if WORLD==0
            pigment=vec4(1.,.933,.38,.91);
          #elif WORLD==5
            pigment=vec4(.49,.87,1.,.72);
          #else
            pigment=vec4(.41,.87,1.,.97);
          #endif
          size=.231;
        #endif
        vec3 delta=mod(seedPos+drift-eye,36.)-18.;
        particle=eye+delta;
        float fade=smoothstep(1.,3.,length(delta))*(1.-smoothstep(11.,18.,length(delta)));
        pigment.a*=fade*(.75+.25*sin(time*2.+seed*43.));
        size*=.4+seed*.89;
      }
      gl_Position=vp*vec4(particle,1.);
      gl_PointSize=clamp(scale*size/max(.01,gl_Position.w),1.,228.);
    }`;
  const light = `#version 300 es
    precision highp float;
    uniform highp int sparks;
    in vec4 pigment;
    out vec4 frag;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=dot(p,p);
      float core=sparks==1?.0:exp(-61.*r);
      float halo=exp(-6.*r);
      frag=vec4(pigment.rgb*(core+.34*halo),pigment.a);
    }`;
  let wingPass, lightPass, haloBuffer, haloVAO;
  function shader(gl, vs, fs, names) {
    const program = groundProgram(gl, vs, fs),
      table = { program };
    for (const name of ["vp", "time", "eye", ...names]) table[name] = gl.getUniformLocation(program, name);
    return table;
  }
  function render(gl, view) {
    if (view.altitude > 89) return;
    if (!wingPass) {
      wingPass = shader(gl, vertex, fragment, ["fog", "centre", "accent"]);
      lightPass = shader(gl, dust, light, ["scale", "sparks"]);
      haloVAO = gl.createVertexArray();
      gl.bindVertexArray(haloVAO);
      const binding = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      haloBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, haloBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(beacons), gl.STATIC_DRAW);
      for (let k = 0; k < 2; k++) {
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k, k === 0 ? 3 : 4, gl.FLOAT, false, 28, k * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, binding);
    }
    function use(p) {
      gl.useProgram(p.program);
      gl.uniform3fv(p.eye, view.eye);
      gl.uniformMatrix4fv(p.vp, false, view.vp);
      gl.uniform1f(p.time, view.time);
    }
    gl.bindVertexArray(null);
    use(wingPass);
    gl.uniform3fv(wingPass.centre, centres);
    gl.uniform3fv(wingPass.fog, view.fog);
    gl.uniform3fv(wingPass.accent, accent);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 144, 32);
    const src = gl.getParameter(gl.BLEND_SRC_RGB),
      dst = gl.getParameter(gl.BLEND_DST_RGB);
    const srcA = gl.getParameter(gl.BLEND_SRC_ALPHA),
      dstA = gl.getParameter(gl.BLEND_DST_ALPHA);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    use(lightPass);
    gl.uniform1f(lightPass.scale, gl.drawingBufferHeight / (2 * view.tan));
    gl.uniform1i(lightPass.sparks, 0);
    gl.drawArrays(gl.POINTS, 0, [832, 1864, 1612, 784, 1200, 716][i]);
    gl.bindVertexArray(haloVAO);
    gl.uniform1i(lightPass.sparks, 1);
    gl.drawArrays(gl.POINTS, 0, beacons.length / 7);
    gl.blendFuncSeparate(src, dst, srcA, dstA);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
  function dispose(gl) {
    if (!wingPass) return;
    gl.deleteProgram(wingPass.program);
    if (lightPass) gl.deleteProgram(lightPass.program);
    gl.deleteBuffer(haloBuffer);
    gl.deleteVertexArray(haloVAO);
    wingPass = lightPass = haloBuffer = haloVAO = null;
  }
  return { render, dispose };
}
