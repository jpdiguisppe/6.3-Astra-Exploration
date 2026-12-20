// Continuous planetary terrain. The walker samples the very same two triangles
// per grid cell that the renderer draws, including at transitions in grid size.
function createTerrain(i, sun) {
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
  // Displaced, ridged noise makes folded spurs running down the mountainsides.
  const relief = [1, 1.15, 0.96, 0.91, 0.83, 0.86][i];
  const basins = [];
  if (i === 3)
    for (let k = 0; k < 28; k++) {
      const a = random() * 6.283,
        r = 30 + random() * 135;
      basins.push([r * sin(a), r * cos(a), 6 + random() * 15]);
    }
  function terrain(x, z) {
    const d = sqrt(x * x + z * z);
    const a = field(x * 0.013 + 4, z * 0.013 + 8) - 0.5,
      b = field(x * 0.016 - 8, z * 0.016 + 6) - 0.5;
    const u = x + a * 28,
      v = z + b * 29;
    const seam = field(u * 0.023 + 1, v * 0.024 + 5) - 0.5;
    const fold = field(u * 0.047 - 7, v * 0.042) - 0.5;
    const fleck = field(x * 0.116 + 12, z * 0.116) - 0.5;
    const grain = field(x * 0.28, z * 0.28 + 1) - 0.5;
    const ridge = 1 - 2 * abs(seam + 0.46 * fold + 0.17 * fleck + 0.071 * grain);
    const ribs = 1 - 2 * abs(fold + 0.23 * fleck + 0.05 * grain);
    // A pass slightly right of centre reveals the farthest range from spawn.
    const side = ease(0.005, 0.56, abs(x / (d + 1) - 0.11));
    const arc = d + a * 25 + seam * 13;
    const foothills = ease(21, 91, arc) * (0.16 + 0.84 * side);
    const valley = ease(109, 182, arc) * (0.23 + 0.77 * side);
    const rim = ease(156, 219, arc) * (0.31 + 0.62 * side);
    const peaks = max(0, 1 - 2.45 * abs(a + 0.26 * seam + 0.12 * fold));
    const flank = 1 - 1.5 * abs(b + 0.25 * seam);
    let h = (0.8 * fleck + 0.19 * grain) * (0.45 + 0.55 * ease(4, 20, d));
    h += ease(5, 34, d) * (4.2 * a + 1.65 * fold + 1.38 * seam);
    h += ease(16, 53, d) * (1.8 * b + 1.8 * ridge - 1.25);
    if (i === 4) {
      const phase = 0.125 * x + 0.216 * z + 3 * a + 2 * b + 0.32 * fold;
      const wave = sin(phase) + 0.23 * sin(2 * phase + 0.49);
      h = 0.28 * h + wave * (0.29 + 1.8 * ease(6, 80, d));
    }
    if (i === 5) h = 0.18 * h + 0.065 * sin(x * 0.57 + z * 0.93 + 6 * a);
    if (i === 3) {
      for (const c of basins) {
        const dx = x - c[0],
          dz = z - c[1],
          q = (dx * dx + dz * dz) / (c[2] * c[2]);
        if (q < 2.25) h += c[2] * (0.074 * exp(-9 * (q - 1) * (q - 1)) - 0.105 * max(0, 1 - q));
      }
    }
    const theRidge = i === 4 ? 0.62 + 0.33 * sin(x * 0.068 + z * 0.064 + 3 * a) : ridge;
    const front = foothills * (2.4 + 4.3 * theRidge + 1.6 * ribs + 6 * b);
    const mid = valley * (2 + 8 * theRidge + 3 * ribs + 9 * peaks + 8 * a);
    const summit = max(0, ridge) * max(0, ridge);
    const back = rim * (4 + 39 * summit + 9 * ribs + 12 * peaks + 14 * flank + 15 * b);
    const distant = ease(222, 335, d) * (17 + 15 * peaks + 11 * ridge);
    return h + relief * (front + 0.8 * mid + 0.54 * back + 0.69 * distant);
  }
  // Uniform near the player's entire travel area, then progressively wider.
  const positive = [];
  for (let n = 1; n <= 132; n++) positive.push(n * 1.25);
  let extent = 165;
  for (let n = 1; extent < 670; n++) {
    extent += min(26, 1.28 * 1.047 ** n);
    positive.push(extent);
  }
  const axis = Float32Array.from([
    ...positive
      .slice()
      .reverse()
      .map((v) => -v),
    0,
    ...positive,
  ]);
  const m = axis.length,
    mid = m >> 1,
    count = m * m;
  const h = new Float32Array(count);
  const indices = new Uint32Array((m - 1) * (m - 1) * 6);
  let k = 0;
  for (let row = 0; row < m; row++)
    for (let col = 0; col < m; col++) {
      const p = row * m + col;
      h[p] = terrain(axis[col], axis[row]);
      if (row === m - 1 || col === m - 1) continue;
      indices[k++] = p;
      indices[k++] = p + m;
      indices[k++] = p + 1;
      indices[k++] = p + 1;
      indices[k++] = p + m;
      indices[k++] = p + m + 1;
    }
  function cell(x) {
    if (abs(x) < 165) return mid + floor(x * 0.8);
    let a = 0,
      b = m - 1;
    while (b - a > 1) {
      const q = (a + b) >> 1;
      if (x < axis[q]) b = q;
      else a = q;
    }
    return a;
  }
  function height(x, z) {
    const col = cell(x),
      row = cell(z),
      p = row * m + col;
    const u = sat((x - axis[col]) / (axis[col + 1] - axis[col]));
    const v = sat((z - axis[row]) / (axis[row + 1] - axis[row]));
    if (u + v <= 1) return h[p] * (1 - u - v) + h[p + 1] * u + h[p + m] * v;
    return h[p + 1] * (1 - v) + h[p + m] * (1 - u) + h[p + m + 1] * (u + v - 1);
  }
  let vertices = null;
  function bake(s) {
    vertices = new Float32Array(count * 8);
    // The light direction is fixed for a landing. Sample the mountain skyline
    // once, avoiding a shadow framebuffer and the associated per-frame pass.
    const walk = [2.8, 5.4, 9, 15, 23, 35, 53, 77, 112, 154, 210, 277];
    const sx = s[0],
      sy = s[1],
      sz = s[2];
    for (let j = 0; j < m; j++)
      for (let a = 0; a < m; a++) {
        const p = j * m + a,
          x = axis[a],
          z = axis[j],
          y = h[p];
        const l = max(0, a - 1),
          r = min(m - 1, a + 1),
          u = max(0, j - 1),
          v = min(m - 1, j + 1);
        const dx = (h[j * m + l] - h[j * m + r]) / (axis[r] - axis[l]);
        const dz = (h[u * m + a] - h[v * m + a]) / (axis[v] - axis[u]);
        const length = sqrt(1 + dx * dx + dz * dz);
        const curvature = h[j * m + l] + h[j * m + r] + h[u * m + a] + h[v * m + a] - 4 * y;
        const ambient = 1 - 0.39 * sat((0.93 * curvature) / (axis[r] - axis[l]));
        let exposure = 1;
        for (let k = 0; k < walk.length && exposure > 0.001; k++) {
          const t = walk[k];
          const delta = y + 0.23 + t * sy - height(x + t * sx, z + t * sz);
          exposure = min(exposure, sat(0.5 + delta / (0.4 + t * 0.1)));
        }
        const n = p * 8;
        vertices[n] = x;
        vertices[n + 1] = y;
        vertices[n + 2] = z;
        vertices[n + 3] = exposure;
        vertices[n + 4] = dx / length;
        vertices[n + 5] = 1 / length;
        vertices[n + 6] = dz / length;
        vertices[n + 7] = ambient;
      }
  }
  if (sun) bake(sun);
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
  layout(location=0) in vec4 positionLight;
  layout(location=1) in vec4 normalAO;
  uniform mat4 vp;
  out vec3 world;
  out vec3 N;
  out vec2 shadowAO;
  void main(){
    world=positionLight.xyz;
    N=normalAO.xyz;
    shadowAO=vec2(positionLight.w,normalAO.w);
    gl_Position=vp*vec4(world,1.);
  }`;
  const frag = `#version 300 es
  #define WORLD ${i}
  precision highp float;
  uniform vec3 eye,sun,fog;
  uniform sampler2D stone;
  uniform float time;
  in vec3 world;
  in vec3 N;
  in vec2 shadowAO;
  out vec4 fragColor;
  void main(){
    vec3 fromEye=world-eye;
    float d=length(fromEye);
    vec3 V=-fromEye/max(.001,d);
    vec3 n=normalize(N);
    vec2 uv=world.xz+vec2(.17,-.28)*world.y;
    vec2 rot=mat2(.8,.6,-.6,.8)*uv;
    vec4 mass=texture(stone,uv*.0045);
    vec4 strata=texture(stone,rot*.022+mass.rg*.019);
    vec4 chips=texture(stone,uv*.095+strata.rg*.006);
    vec4 grit=texture(stone,rot*.34);
    vec4 dust=texture(stone,uv*1.61);
    float patches=.61*mass.r+.39*strata.r;
    float grain=dust.a-.5, pebbles=grit.b-.19;
    float uneven=.47*chips.r+.32*grit.r+.21*dust.r;
    float jagged=1.-smoothstep(.07,.24,chips.g);
    float slope=1.-n.y;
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
      float shelf=smoothstep(.26,.56,patches+.04*world.y+.11*(grit.r-.5));
      base=mix(vec3(.22,.51,.72),vec3(.90,.965,1.),shelf);
      base-=vec3(.24,.11,.05)*(1.-shelf)*(1.-smoothstep(.035,.125,strata.g));
      micro=.23*micro+.08*grit.r+.034*dust.r;
      spec=.4-.26*shelf;gloss=66.;
    #elif WORLD == 2
      rock=vec3(.34,.145,.104);
      base=mix(vec3(.12,.097,.115),vec3(.39,.217,.15),lightSoil);
      float edges=strata.g+.14*(chips.r-.48)+.16*(grit.r-.5);
      float activeLava=smoothstep(.41,.66,mass.r+.13*(chips.r-.5));
      float hot=activeLava*(1.-smoothstep(.004,.06,edges));
      float glow=activeLava*(1.-smoothstep(.0,.26,edges));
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
      float pool=1.-smoothstep(-.17,.25,world.y+.48*(chips.r-.5)+.062*grit.r);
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
    float sunlight=smoothstep(.04,.985,shadowAO.x);
    float diffuse=max(dot(sun,n),0.)*sunlight;
    float shine=pow(max(dot(reflect(-sun,n),V),0.),gloss)*spec*sunlight;
    vec3 sky=mix(fog,vec3(.64,.74,.87),.48);
    vec3 ambient=sky*(.26+.29*max(n.y,0.))+.08;
    vec3 col=base*(ambient+vec3(.83,.754,.66)*diffuse)*shadowAO.y+shine+emit;
    #if WORLD == 5
      col=mix(col,fog,pool*.52*pow(1.-max(dot(V,n),0.),3.));
    #endif
    float haze=smoothstep(7.,277.,d);
    haze=mix(haze,1.-exp(-d*.0052),.46);
    haze=mix(haze,1.,smoothstep(280.,470.,d));
    fragColor=vec4(mix(col,fog,haze),1.);
  }`;
  let program, vao, vbo, ibo, tex, loc;
  function setup(gl, s) {
    if (!vertices) bake(s);
    program = groundProgram(gl, vert, frag);
    loc = {};
    for (const name of ["vp", "eye", "sun", "fog", "time", "stone"])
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
    const oldTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    if (!program) setup(gl, view.sun);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc.stone, unit - gl.TEXTURE0);
    gl.uniformMatrix4fv(loc.vp, false, view.vp);
    gl.uniform3fv(loc.eye, view.eye);
    gl.uniform3fv(loc.sun, view.sun);
    gl.uniform3fv(loc.fog, view.fog);
    if (loc.time !== null) gl.uniform1f(loc.time, view.time);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    gl.bindTexture(gl.TEXTURE_2D, oldTexture);
    gl.bindVertexArray(oldVao);
    gl.useProgram(oldProgram);
  }
  function dispose(gl) {
    if (!program) return;
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(vbo);
    gl.deleteBuffer(ibo);
    gl.deleteTexture(tex);
    gl.deleteProgram(program);
    program = vao = vbo = ibo = tex = loc = null;
  }
  return { height, draw, dispose };
}
