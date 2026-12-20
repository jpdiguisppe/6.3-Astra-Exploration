// Terrain and scenery share one atmospheric model. From above, most of a
// downward ray is in clear air. Grazing rays traverse much more of the haze.
const surfaceAirGLSL = `
  uniform float clearance;
  float surfaceHaze(float distanceToEye, float facing){
    float d=distanceToEye*inversesqrt(1.+clearance*clearance/(43.*43.));
    float haze=mix(smoothstep(7.,277.,d),1.-exp(-d*.0052),.46);
    haze=mix(haze,1.,smoothstep(280.,470.,d));
    float limb=1.-clamp(facing,0.,1.);
    return mix(haze,1.,.59*limb*limb*limb*smoothstep(0.,64.,clearance));
  }
`;

// Test a whole patch or prop cluster against the spherical horizon and
// the four side planes of the camera. A visible summit may hide its base.
function surfaceVisibility(view, radius, inner) {
  const [x, y, z] = view.eye,
    vp = view.vp;
  const distance = Math.hypot(x, y, z);
  const horizon = Math.acos(Math.min(1, inner / distance));
  function plane(axis, sign) {
    return Math.hypot(vp[3] + sign * vp[axis], vp[7] + sign * vp[axis + 4], vp[11] + sign * vp[axis + 8]);
  }
  const mx = Math.max(plane(0, 1), plane(0, -1));
  const my = Math.max(plane(1, 1), plane(1, -1));
  return (n, extent, bound) => {
    if (x * n[0] + y * n[1] + z * n[2] < distance * Math.cos(horizon + extent)) return false;
    const a = n[0] * radius,
      b = n[1] * radius,
      c = n[2] * radius;
    const w = vp[3] * a + vp[7] * b + vp[11] * c + vp[15];
    const u = vp[0] * a + vp[4] * b + vp[8] * c + vp[12];
    const v = vp[1] * a + vp[5] * b + vp[9] * c + vp[13];
    return Math.abs(u) <= w + mx * bound && Math.abs(v) <= w + my * bound;
  };
}

// A closed cube sphere with a continuous, radial walking surface.
function createTerrain(i, sun, R) {
  const { abs, sin, cos, min, max, floor, sqrt, exp } = Math;
  const seed = 19007 + 401 * i;
  let randomState = seed;
  const random = () => (randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0) / 4294967296;
  const table = Float32Array.from({ length: 65536 }, random);
  const sat = (t) => min(1, max(0, t));
  function ease(lo, hi, x) {
    const t = sat((x - lo) / (hi - lo));
    return t * t * (3 - 2 * t);
  }
  function field(x, z, mask = 255) {
    const a = floor(x),
      b = floor(z),
      l = a & mask,
      r = (a + 1) & mask,
      d = (b & mask) << 8,
      u = ((b + 1) & mask) << 8;
    let tx = x - a,
      tz = z - b;
    tx *= tx * (3 - 2 * tx);
    tz *= tz * (3 - 2 * tz);
    return (
      ((1 - tx) * table[d + l] + tx * table[d + r]) * (1 - tz) +
      ((1 - tx) * table[u + l] + tx * table[u + r]) * tz
    );
  }
  // Evaluate geology in world coordinates, never in the six cube charts.
  // Noise and crater fields are continuous even at the corners of the cube.
  function noise(x, y, z) {
    const a = floor(x),
      b = floor(y),
      c = floor(z);
    const k = a + b * 181 + c * 2927;
    let u = x - a,
      v = y - b,
      w = z - c;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    w *= w * (3 - 2 * w);
    const p = (1 - u) * table[k & 65535] + u * table[(k + 1) & 65535];
    const q = (1 - u) * table[(k + 181) & 65535] + u * table[(k + 182) & 65535];
    const r = (1 - u) * table[(k + 2927) & 65535] + u * table[(k + 2928) & 65535];
    const s = (1 - u) * table[(k + 3108) & 65535] + u * table[(k + 3109) & 65535];
    return ((1 - v) * p + v * q) * (1 - w) + ((1 - v) * r + v * s) * w - 0.5;
  }
  function crater(x, y, z) {
    const a = floor(x),
      b = floor(y),
      c = floor(z);
    const k = a + 191 * b + 4127 * c;
    const radius = 0.135 + 0.171 * table[k & 65535];
    const dx = x - a - 0.42 - 0.16 * table[(k + 1) & 65535];
    const dy = y - b - 0.42 - 0.16 * table[(k + 2) & 65535];
    const dz = z - c - 0.42 - 0.16 * table[(k + 3) & 65535];
    const q = (dx * dx + dy * dy + dz * dz) / (radius * radius);
    return q < 1.8 ? radius * (5 * exp(-14 * (q - 1) * (q - 1)) - 12 * max(0, 1 - q)) : 0;
  }
  const relief = [1, 1.14, 1.04, 0.92, 0.88, 0.87][i];
  function terrain(x, y, z) {
    const d = sqrt(x * x + (y - R) * (y - R) + z * z);
    const a = noise(x * 0.009 + 1.6, y * 0.009, z * 0.009 - 0.65);
    const b = noise(x * 0.015 + 4, y * 0.015 - 8, z * 0.015 + 2);
    const u = x + 15 * b,
      v = y - 22 * a,
      w = z + 13 * (a + b);
    const crease = noise(u * 0.025, v * 0.025 + 7.5, w * 0.025 + 2.1);
    const fold = noise(u * 0.054 - 6.4, v * 0.054, w * 0.054);
    const fleck = noise(0.123 * x, 0.123 * y + 6, 0.123 * z);
    const grit = noise(0.216 * x + 5, 0.216 * y, 0.216 * z);
    const ridge = max(0, 1 - 1.95 * abs(crease + 0.32 * fold + 0.11 * fleck));
    let h =
      (0.81 * fleck + 0.265 * grit) * (0.35 + 0.65 * ease(3, 25, d)) +
      ease(5, 40, d) * (3.9 * b + 1.75 * fold + 1.35 * crease);
    if (i === 3)
      h += ease(33, 62, d) * (crater(x / 55, y / 55, z / 55) + 0.4 * crater(x / 25, y / 25, z / 25));
    if (i === 4) {
      const phase = 0.13 * x + 0.087 * y + 0.2 * z + 3 * a + 2 * b + 0.31 * fold;
      h = 0.29 * h + (sin(phase) + 0.24 * sin(2 * phase + 0.49)) * (0.27 + 2.19 * ease(7, 75, d));
    }
    if (i === 5) h = 0.21 * h + 0.059 * sin(0.42 * x + 0.24 * y + 0.97 * z + 6 * a);
    // The rolling lowlands extend across the entire globe. Tall, ridged
    // ranges occupy bands of uplift, interrupted by broad passes.
    const band = noise(0.0064 * x, 0.0064 * y + 2.4, 0.0064 * z - 6.3);
    const uplift = ease(-0.16, 0.355, band + 0.38 * a + 0.23 * b);
    const crest = i === 4 ? 0.53 + 0.42 * cos(0.08 * x + 0.057 * y + 0.063 * z + 3 * a) : ridge * ridge;
    const highlands =
      uplift * (11 + 16 * crest + 6 * b + 8 * fold) + (i === 5 ? 1.4 : 7) * (a + 0.34 * crease);
    // Open an approach to the landmark, with high shoulders on each side.
    // Keep the first range close enough to be visible above the curved horizon.
    const shoulder = ease(0.045, 0.59, abs(x / (d + 1) - 0.076));
    const distance = d + 16 * b + 8 * a;
    const range = ease(34, 85, distance) * (1 - ease(96, 158, distance));
    const opening = range * (0.12 + 0.88 * shoulder) * (17 + 17 * crest + 7 * fold + 7 * b);
    return h + relief * (opening + ease(72, 147, d) * highlands);
  }

  // Each chart uses cyclic axes: ±X has YZ coordinates, ±Y has ZX, ±Z has XY.
  // Equal angular steps avoid over-tessellating the corners. Boundary samples
  // share a single index, so their positions and lighting match bit for bit.
  const n = 16 * Math.round((R * 0.39 + 87) / 16);
  const m = n + 1;
  const count = 6 * n * n + 2;
  const vertices = new Float32Array(count * 8);
  const indices = new Uint32Array(36 * n * n);
  const charts = new Uint32Array(6 * m * m);
  const angles = new Float64Array(m);
  const edge = new Map(),
    patches = [];
  // RGBA keeps rows aligned even when the chart width is odd.
  const heightMap = new Uint8Array(6 * m * m * 4);
  for (let k = 0; k <= n; k++)
    angles[k] = k === 0 ? -1 : k === n ? 1 : Math.tan((k / n - 0.5) * Math.PI * 0.5);
  let cursor = 0,
    written = 0,
    minRadius = R;
  function sample(face, col, row) {
    const top = face % 2 ? 0 : n;
    const side = face >> 1;
    const x = side === 0 ? top : side === 1 ? row : col;
    const y = side === 0 ? col : side === 1 ? top : row;
    const z = side === 0 ? row : side === 1 ? col : top;
    if (col === 0 || col === n || row === 0 || row === n) {
      const key = (x * m + y) * m + z;
      const saved = edge.get(key);
      if (saved !== undefined) return saved;
      edge.set(key, cursor);
    }
    const a = angles[x],
      b = angles[y],
      c = angles[z];
    const length = sqrt(a * a + b * b + c * c),
      scale = R / length;
    const value = terrain(a * scale, b * scale, c * scale);
    const radial = (R + value) / length;
    const j = 8 * cursor;
    vertices[j] = a * radial;
    vertices[j + 1] = b * radial;
    vertices[j + 2] = c * radial;
    vertices[j + 3] = value;
    minRadius = min(minRadius, R + value);
    return cursor++;
  }
  function triangle(a, b, c) {
    indices[written++] = a;
    indices[written++] = b;
    indices[written++] = c;
    a *= 8;
    b *= 8;
    c *= 8;
    const bx = vertices[b] - vertices[a],
      by = vertices[b + 1] - vertices[a + 1],
      bz = vertices[b + 2] - vertices[a + 2];
    const cx = vertices[c] - vertices[a],
      cy = vertices[c + 1] - vertices[a + 1],
      cz = vertices[c + 2] - vertices[a + 2];
    const x = by * cz - bz * cy,
      y = bz * cx - bx * cz,
      z = bx * cy - by * cx;
    const h = vertices[a + 3] + vertices[b + 3] + vertices[c + 3];
    // Area-weighted normals and a discrete curvature term for local occlusion.
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? a : k === 1 ? b : c;
      vertices[p + 4] += x;
      vertices[p + 5] += y;
      vertices[p + 6] += z;
      vertices[p + 7] += h - 3 * vertices[p + 3];
    }
  }
  for (let f = 0; f < 6; f++) {
    const offset = f * m * m;
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++) {
        const p = offset + y * m + x;
        const idx = sample(f, x, y);
        charts[p] = idx;
        // Fixed-point RG, so filtered samples preserve sub-centimetre relief.
        const h = Math.round((vertices[idx * 8 + 3] + 128) * 256);
        heightMap[4 * p] = h >> 8;
        heightMap[4 * p + 1] = h & 255;
        heightMap[4 * p + 3] = 255;
      }
    const span = n / 8;
    for (let y = 0; y < n; y += span)
      for (let x = 0; x < n; x += span) {
        const start = written;
        let peak = R;
        for (let row = y; row < y + span; row++)
          for (let col = x; col < x + span; col++) {
            const p = offset + row * m + col;
            const a = charts[p],
              b = charts[p + 1],
              c = charts[p + m],
              d = charts[p + m + 1];
            peak = max(
              peak,
              R + max(vertices[8 * a + 3], vertices[8 * b + 3], vertices[8 * c + 3], vertices[8 * d + 3]),
            );
            if (f % 2) {
              triangle(a, c, b);
              triangle(b, c, d);
            } else {
              triangle(a, b, c);
              triangle(b, d, c);
            }
          }
        const p = charts[offset + (y + span / 2) * m + x + span / 2] * 8;
        const scale = 1 / (R + vertices[p + 3]);
        const dir = [vertices[p] * scale, vertices[p + 1] * scale, vertices[p + 2] * scale];
        patches.push({ start, count: written - start, dir, peak });
      }
  }
  for (let p = 0; p < vertices.length; p += 8) {
    const x = vertices[p + 4],
      y = vertices[p + 5],
      z = vertices[p + 6],
      inv = 1 / sqrt(x * x + y * y + z * z);
    vertices[p + 4] = x * inv;
    vertices[p + 5] = y * inv;
    vertices[p + 6] = z * inv;
    vertices[p + 7] = 1 - 0.44 * sat(vertices[p + 7] * 0.093);
  }
  // Conservative angular horizon culling. Include the half-diagonal of a
  // chart tile, its tallest summit, and the observer's altitude.
  const inner = minRadius - 0.15;
  for (const patch of patches) {
    const relief = max(R - inner, patch.peak - R);
    patch.horizon = Math.acos(inner / patch.peak) + 0.19;
    patch.bound = sqrt(relief * relief + R * patch.peak * 0.19 * 0.19);
  }

  function height(dir) {
    const x = abs(dir[0]),
      y = abs(dir[1]),
      z = abs(dir[2]);
    const k = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
    const face = 2 * k + Number(dir[k] < 0);
    const mag = abs(dir[k]);
    const u = dir[(k + 1) % 3] / mag,
      v = dir[(k + 2) % 3] / mag;
    const col = min(n - 1, max(0, floor((0.5 + (Math.atan(u) * 2) / Math.PI) * n)));
    const row = min(n - 1, max(0, floor((0.5 + (Math.atan(v) * 2) / Math.PI) * n)));
    const p = face * m * m + row * m + col;
    const du = (u - angles[col]) / (angles[col + 1] - angles[col]);
    const dv = (v - angles[row]) / (angles[row + 1] - angles[row]);
    // Select the matching triangle, then intersect its plane with the ray.
    // Linear interpolation of vertex elevations would ignore sphere curvature.
    const a = 8 * charts[du + dv <= 1 ? p : p + m + 1],
      b = 8 * charts[p + 1],
      c = 8 * charts[p + m];
    const bx = vertices[b] - vertices[a],
      by = vertices[b + 1] - vertices[a + 1],
      bz = vertices[b + 2] - vertices[a + 2];
    const cx = vertices[c] - vertices[a],
      cy = vertices[c + 1] - vertices[a + 1],
      cz = vertices[c + 2] - vertices[a + 2];
    const nx = by * cz - bz * cy,
      ny = bz * cx - bx * cz,
      nz = bx * cy - by * cx;
    return (
      (nx * vertices[a] + ny * vertices[a + 1] + nz * vertices[a + 2]) /
        (nx * dir[0] + ny * dir[1] + nz * dir[2]) -
      R
    );
  }
  // Seamless material atlas. Channels store fractal height, cellular edges,
  // rounded gravel with a recessed perimeter, and fine stochastic grain.
  function material() {
    const size = 256,
      pixels = new Uint8Array(size * size * 4);
    let p = 0;
    for (let j = 0; j < size; j++)
      for (let a = 0; a < size; a++) {
        const u = a / size,
          v = j / size;
        const noise =
          0.45 * field(u * 8, v * 8, 7) +
          0.265 * field(u * 16, v * 16, 15) +
          0.15 * field(u * 32, v * 32, 31) +
          0.09 * field(u * 64, v * 64, 63) +
          0.045 * field(u * 128, v * 128, 127);
        const x = u * 16,
          y = v * 16;
        let first = 8,
          next = 8,
          r = 0;
        for (let b = floor(y) - 1; b <= floor(y) + 1; b++)
          for (let c = floor(x) - 1; c <= floor(x) + 1; c++) {
            const key = (b & 15) * 16 + (c & 15);
            const dx = x - c - 0.12 - 0.76 * table[key],
              dy = y - b - 0.12 - 0.76 * table[key + 256];
            const distance = dx * dx + dy * dy;
            if (distance < first) {
              next = first;
              first = distance;
              r = table[key + 512];
            } else if (distance < next) next = distance;
          }
        const f = sqrt(first),
          q = f / (0.052 + 0.21 * r * r);
        const pebble = (0.5 + 0.5 * r) * (sqrt(max(0, 1 - q * q)) - 0.19 * exp(-23 * (q - 1.1) * (q - 1.1)));
        pixels[p++] = 255 * noise;
        pixels[p++] = 255 * sat((sqrt(next) - f) * 1.4);
        pixels[p++] = 255 * sat(0.19 + 0.81 * pebble);
        pixels[p++] = 255 * random();
      }
    return pixels;
  }
  const atlas = material();
  const vert = `#version 300 es
  precision highp float;
  layout(location=0) in vec4 positionHeight;
  layout(location=1) in vec4 normalAO;
  uniform mat4 vp;
  uniform highp sampler2D topo;
  uniform vec3 sun;
  uniform float radius;
  out vec3 world;
  out vec3 N;
  out vec2 shadowAO;
  // Project a ray to the same angular chart as the CPU height query.
  float elevation(vec3 q){
    vec3 a=abs(q);
    bool x=a.x>=a.y&&a.x>=a.z;
    bool y=!x&&a.y>=a.z;
    vec3 c=x?q.xyz:(y?q.yzx:q.zxy);
    float face=(x?0.:(y?2.:4.))+(c.x<0.?1.:0.);
    vec2 uv=atan(c.yz/abs(c.x))*.6366197724+.5;
    float size=float(textureSize(topo,0).x);
    uv=((size-1.)*uv+.5)/size;
    uv.y=(uv.y+face)/6.;
    return dot(textureLod(topo,uv,0.).rg,vec2(255.,255./256.))-128.;
  }
  void main(){
    world=positionHeight.xyz;
    N=normalAO.xyz;
    gl_Position=vp*vec4(world,1.);
    float light=1.;
    if(max(abs(gl_Position.x),abs(gl_Position.y))<gl_Position.w+16.){
      float t=3.5;
      for(int j=0;j<8;j++){
        vec3 p=world+sun*t;
        float above=length(p)-radius;
        if(above>64.) break;
        float gap=above-elevation(p)+.31;
        light=min(light,clamp(.5+gap/(.65+.095*t),0.,1.));
        if(light==0.) break;
        t*=1.59;
      }
    }
    shadowAO=vec2(light,normalAO.w);
  }`;
  const frag = `#version 300 es
  #define WORLD ${i}
  precision highp float;
  uniform vec3 eye,sun,fog;
  uniform sampler2D stone;
  uniform float time,radius;
  ${surfaceAirGLSL}
  in vec3 world;
  in vec3 N;
  in vec2 shadowAO;
  out vec4 fragColor;
  vec4 stoneAt(vec3 p, vec3 weights){
    return weights.x*texture(stone,p.yz)+weights.y*texture(stone,p.zx)+weights.z*texture(stone,p.xy);
  }
  void main(){
    vec3 fromEye=world-eye;
    float d=length(fromEye);
    vec3 V=-fromEye/max(.001,d);
    vec3 n=normalize(N);
    vec3 up=normalize(world);
    float altitude=length(world)-radius;
    float aerial=smoothstep(18.,104.,clearance);
    vec3 weights=up*up;
    weights*=weights;
    weights/=dot(weights,vec3(1.));
    vec3 q=world;
    vec2 rot=vec2(dot(q,vec3(.8,.28,.6)),dot(q,vec3(-.6,.42,.8)));
    vec4 mass=stoneAt(q*.0045,weights);
    vec4 strata=stoneAt(q*.022+mass.rgr*.019,weights);
    vec4 chips=stoneAt(q*.095+strata.grg*.006,weights);
    vec4 grit=stoneAt(q*.34,weights);
    vec4 dust=stoneAt(q*1.61,weights);
    float patches=.61*mass.r+.39*strata.r;
    float grain=dust.a-.5, pebbles=grit.b-.19;
    float uneven=.47*chips.r+.32*grit.r+.21*dust.r;
    float jagged=1.-smoothstep(.07,.24,chips.g);
    float slope=1.-dot(n,up);
    float cliff=smoothstep(.062,.39,slope+.22*(strata.r-.5));
    float lightSoil=smoothstep(.25,.78,patches+.24*(uneven-.5));
    float micro=uneven*.68+pebbles*.24+.12*chips.b+.043*grain-.084*jagged;
    float spec=.045, gloss=25.;
    vec3 rock,base,emit=vec3(0.);
    #if WORLD == 0
      rock=vec3(.22,.31,.30);
      base=mix(vec3(.058,.218,.209),vec3(.36,.66,.35),lightSoil);
      float moss=smoothstep(.44,.67,strata.r+.27*(dust.r-.5));
      base=mix(base,vec3(.64,.77,.31),moss*.39);
      micro+=.095*dust.r;
    #elif WORLD == 1
      rock=vec3(.25,.41,.65);
      float shelf=smoothstep(.26,.56,patches+.04*altitude+.11*(grit.r-.5));
      base=mix(vec3(.22,.51,.72),vec3(.90,.965,1.),shelf);
      base-=vec3(.24,.11,.05)*(1.-shelf)*(1.-smoothstep(.035,.125,strata.g));
      micro=.23*micro+.08*grit.r+.034*dust.r;
      spec=.4-.26*shelf;gloss=66.;
    #elif WORLD == 2
      rock=vec3(.34,.145,.104);
      base=mix(vec3(.12,.097,.115),vec3(.39,.217,.15),lightSoil);
      float edges=strata.g+.14*(chips.r-.48)+.16*(grit.r-.5);
      float activeLava=smoothstep(.41,.66,mass.r+.13*(chips.r-.5));
      float hot=activeLava*(1.-smoothstep(.004,.06+.05*aerial,edges));
      float glow=activeLava*(1.-smoothstep(.0,.26+.07*aerial,edges));
      float heat=.87+.13*sin(time*1.7+world.x*.44+world.z*.72);
      emit=heat*(vec3(1.36,.45,.046)*hot+vec3(.59,.046,.004)*glow);
      micro+=.14*smoothstep(.04,.13,edges)+.11*chips.b;
    #elif WORLD == 3
      rock=vec3(.381,.285,.486);
      base=mix(vec3(.28,.19,.39),vec3(.76,.60,.79),lightSoil);
      float ejecta=smoothstep(.48,.69,grit.r+.35*(chips.r-.43));
      base+=vec3(.12,.097,.135)*ejecta;
      micro+=.165*chips.b;
    #elif WORLD == 4
      rock=vec3(.58,.31,.18);
      float wave=sin(10.6*rot.y+2.1*sin(rot.x*.94)+8.2*chips.r);
      float wind=(.5+.5*wave)*(1.-smoothstep(8.,22.,d));
      base=mix(vec3(.61,.33,.155),vec3(.99,.765,.408),lightSoil);
      base*=.936+.091*wind;
      micro=.165*micro+.078*wind+.036*dust.r;
    #else
      rock=vec3(.13,.29,.38);
      float pool=1.-smoothstep(-.17,.25,altitude+.48*(chips.r-.5)+.062*grit.r);
      float ripple=sin(9.*rot.x+4.*chips.r+1.7*sin(rot.y*1.44)+time*1.13);
      float foam=1.-smoothstep(.0,.105,abs(pool-.53));
      base=mix(vec3(.23,.61,.64),vec3(.04,.28,.42),pool)+foam*vec3(.26,.22,.19);
      micro=mix(.48*micro,.036*ripple+.034*grit.r,pool);
      spec=.16+.62*pool;gloss=78.;
    #endif
    // Screen-space height gradient expressed on the local tangent plane.
    vec3 dx=dFdx(world),dy=dFdy(world);
    vec3 R1=cross(dy,n),R2=cross(n,dx);
    float det=dot(dx,R1);
    vec3 grad=(dFdx(micro)*R1+dFdy(micro)*R2)*sign(det)/max(abs(det),.0000001);
    n=normalize(n-.062*grad*(1.-smoothstep(13.,60.,d)));
    base=mix(base,rock,cliff);
    base*=.89+.27*(uneven-.5)+.21*chips.r+.11*grain+.22*pebbles-.075*jagged;
    base*=1.+aerial*(.18*(lightSoil-.5)+.11*smoothstep(1.,24.,altitude));
    float night=aerial*(1.-smoothstep(-.15,.16,dot(up,sun)));
    float sunlight=smoothstep(.04,.985,shadowAO.x)*(1.-night);
    float diffuse=max(dot(sun,n),0.)*sunlight;
    float shine=pow(max(dot(reflect(-sun,n),V),0.),gloss)*spec*sunlight;
    vec3 sky=mix(fog,vec3(.64,.74,.87),.48);
    vec3 ambient=sky*(.26+.29*max(dot(n,up),0.))+.08;
    ambient*=mix(vec3(1.),vec3(.35,.42,.59),night);
    vec3 col=base*(ambient+vec3(.83,.754,.66)*diffuse)*shadowAO.y+shine+emit;
    #if WORLD == 5
      col=mix(col,fog,pool*.52*pow(1.-max(dot(V,n),0.),3.));
    #endif
    float haze=surfaceHaze(d,dot(V,up));
    fragColor=vec4(mix(col,fog,haze),1.);
  }`;
  let program, vao, vbo, ibo, tex, topo, loc;
  function setup(gl) {
    program = groundProgram(gl, vert, frag);
    loc = {};
    for (const name of ["vp", "eye", "sun", "fog", "time", "stone", "radius", "topo", "clearance"])
      loc[name] = gl.getUniformLocation(program, name);
    const oldArray = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (let a = 0; a < 2; a++) {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 32, a * 16);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, oldArray);
    ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    topo = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, topo);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, m, m * 6, 0, gl.RGBA, gl.UNSIGNED_BYTE, heightMap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  function draw(gl, view) {
    const oldProgram = gl.getParameter(gl.CURRENT_PROGRAM);
    const oldVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const oldTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.activeTexture(gl.TEXTURE1);
    const oldTopo = gl.getParameter(gl.TEXTURE_BINDING_2D);
    if (!program) setup(gl);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, topo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc.stone, 0);
    gl.uniform1i(loc.topo, 1);
    gl.uniform1f(loc.radius, R);
    gl.uniform1f(loc.clearance, view.altitude ?? 0);
    gl.uniformMatrix4fv(loc.vp, false, view.vp);
    gl.uniform3fv(loc.eye, view.eye);
    gl.uniform3fv(loc.sun, view.sun);
    gl.uniform3fv(loc.fog, view.fog);
    if (loc.time !== null) gl.uniform1f(loc.time, view.time);
    const visible = surfaceVisibility(view, R, inner);
    let begin = 0,
      total = 0;
    for (const p of patches) {
      if (visible(p.dir, p.horizon, p.bound)) {
        if (!total) begin = p.start;
        total += p.count;
      } else if (total) {
        gl.drawElements(gl.TRIANGLES, total, gl.UNSIGNED_INT, begin * 4);
        total = 0;
      }
    }
    if (total) gl.drawElements(gl.TRIANGLES, total, gl.UNSIGNED_INT, begin * 4);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, oldTopo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, oldTexture);
    gl.activeTexture(unit);
    gl.bindVertexArray(oldVao);
    gl.useProgram(oldProgram);
  }
  function dispose(gl) {
    if (!program) return;
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(vbo);
    gl.deleteBuffer(ibo);
    gl.deleteTexture(tex);
    gl.deleteTexture(topo);
    gl.deleteProgram(program);
    program = vao = vbo = ibo = tex = topo = loc = null;
  }
  return { height, draw, dispose, vertices, indices, patches, inner };
}
