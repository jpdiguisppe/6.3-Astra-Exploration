function createScenery(i, height, sun) {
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
  const landmark = {
    x: X,
    z: Z,
    name: ["Verdant Crown", "Glacier Gate", "Cinder Organ", "Spore Cathedral", "Sun Dial", "Tidal Spiral"][i],
  };
  const obstacles = [];
  const block = (x, z, r) => {
    if (r > 0.49 && hypot(x, z) < 162) obstacles.push({ x, z, r });
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (v) => shade(v, 1 / (hypot(...v) || 1));
  const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
  const at = (x, z, h = 0) => [x, height(x, z) + h, z];
  let data = new Float32Array(1 << 19),
    end = 0;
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
  // Small terrain-conforming contact shadows, offset away from the sun.
  const cast = norm([-sun[0], 0, -sun[2]]);
  function shadow(x, z, r, h) {
    const len = min(r * 2.7, h * 0.65),
      l = r * 1.48 + len * 0.5,
      w = r * 1.4;
    const n = r > 1 ? 11 : 7,
      count = r > 1 ? 4 : 2;
    const pt = (t, j) => {
      const a = (j * TAU) / n,
        u = l * t * cos(a) + len * 0.5,
        v = w * t * sin(a);
      return at(x + u * cast[0] + v * cast[2], z + u * cast[2] - v * cast[0], 0.022 + 0.005 * r);
    };
    const v = (p, t) => vertex(p, dark, [0, 1, 0], -1 - 0.48 * (1 - t * t));
    let prev = Array.from({ length: n }, (_, j) => pt(0, j));
    for (let s = 1; s <= count; s++) {
      const f = s / count,
        b = (s - 1) / count,
        ring = prev.map((_, j) => pt(f, j));
      for (let j = 0; j < n; j++) {
        const m = (j + 1) % n;
        v(prev[j], b);
        v(ring[j], f);
        v(ring[m], f);
        if (s > 1) {
          v(prev[j], b);
          v(ring[m], f);
          v(prev[m], b);
        }
      }
      prev = ring;
    }
  }
  function jewel(p, h, r, c, lit = 0.72) {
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
    if (r > 0.37) shadow(x, z, r, h);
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
    if (r > 0.37) shadow(x, z, r, h);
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
    if (large || r > 0.43) shadow(x, z, r, h);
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
      shadow(x, z, h * 0.29, h);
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
    shadow(X, Z, 4, 11);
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
      shadow(x, Z, 2, 11);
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
    shadow(X, Z, 3.6, 12);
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
  for (let j = 0; j < 296; j++) {
    const a = rand() * TAU,
      r = vary(6, 163),
      x = r * cos(a),
      z = r * sin(a);
    if (hypot(x - X, z - Z) < 11 || (z < 0 && z > -49 && abs(x) < 0.33 * -z + 2)) continue;
    const s = vary(0.48, 1.46) * min(2.6, r * 0.079);
    if (j % 4 === 0) feature(x, z, s);
    else stone(x, z, s * 0.84, s * vary(0.43, 1.97), true);
    for (let k = 0; k < 4; k++) {
      const a1 = rand() * TAU,
        r1 = vary(0.85, 4.52),
        dx = x + cos(a1) * r1,
        dz = z + sin(a1) * r1;
      if (hypot(dx, dz) < 6.4) continue;
      if (k === 2 && j % 2 === 0) feature(dx, dz, 0.64 * s);
      else stone(dx, dz, vary(0.13, 0.44), vary(0.11, 0.38), false);
    }
  }
  for (let j = 0; j < 280; j++) {
    const a = rand() * TAU,
      r = vary(6.25, 62),
      x = r * cos(a),
      z = r * sin(a);
    if (j % 4 === 0) feature(x, z, vary(0.18, 0.78));
    else stone(x, z, vary(0.06, 0.22), vary(0.045, 0.18), false);
  }
  for (let j = 0; j < 65; j++) {
    const a = (j * TAU) / 65,
      r = vary(173, 218);
    stone(r * cos(a), r * sin(a), vary(4, 13), vary(2, 11), true);
  }
  const vs = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 tint;
layout(location=2) in vec3 normal;
layout(location=3) in float energy;
uniform mat4 vp;
uniform vec3 sun,eye,fog;
uniform float time;
out vec3 color;
out float opacity;
void main(){
  vec3 v=eye-pos;
  float dist=length(v);
  float haze=smoothstep(8.,260.,dist);
  float direct=max(0.,dot(normal,sun));
  float hemi=.37+.22*(normal.y*.5+.5);
  float rim=pow(1.-clamp(abs(dot(normal,v/max(.001,dist))),0.,1.),3.);
  vec3 reflected=tint*(hemi+.62*direct)+fog*(.056+rim*.14);
  float shimmer=.905+.095*sin(2.5*time+pos.y*.73+pos.x*.17);
  vec3 lit=mix(reflected,tint*1.32*shimmer+vec3(.09),max(0.,energy));
  color=mix(lit,fog,haze);
  opacity=energy<0.?(-1.-energy)*(1.-haze):1.;
  gl_Position=vp*vec4(pos,1.);
}`;
  const fs = `#version 300 es
precision highp float;
in vec3 color;
in float opacity;
out vec4 frag;
void main(){
  if(opacity<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>=opacity)discard;
  frag=vec4(color,1.);
}`;
  const mesh = data.slice(0, end);
  data = null;
  let vao, buffer, program, uniform;
  function draw(gl, view) {
    const previous = gl.getParameter(gl.CURRENT_PROGRAM),
      old = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    if (!program) {
      const binding = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      program = groundProgram(gl, vs, fs);
      uniform = {};
      for (const key of ["vp", "sun", "eye", "fog", "time"])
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
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    gl.uniformMatrix4fv(uniform.vp, false, view.vp);
    for (const key of ["sun", "eye", "fog"]) gl.uniform3fv(uniform[key], view[key]);
    gl.uniform1f(uniform.time, view.time);
    gl.drawArrays(gl.TRIANGLES, 0, end / 10);
    gl.bindVertexArray(old);
    gl.useProgram(previous);
  }
  function dispose(gl) {
    if (program) gl.deleteProgram(program);
    if (vao) gl.deleteVertexArray(vao);
    if (buffer) gl.deleteBuffer(buffer);
    program = vao = buffer = null;
  }
  return { draw, dispose, landmark, obstacles, mesh };
}
