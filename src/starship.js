// Camera-space flight model. Loft the body, paired thrust bells and aerofoils
// once, then rotate the same mesh in the hangar view and during flight.
const paintShip = (() => {
  const { abs, min, max, hypot, sin, cos, sqrt, exp, PI } = Math;
  const ceramic = 0,
    hull = 1,
    brass = 2,
    windowGlass = 3,
    plasma = 4,
    alloy = 5,
    frost = 6,
    panel = 7;
  const tau = 2 * PI;
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross3 = (a, b) => [a[1] * b[2] - b[1] * a[2], a[2] * b[0] - b[2] * a[0], a[0] * b[1] - b[0] * a[1]];
  function norm3(v) {
    const d = hypot(...v) || 1;
    return [v[0] / d, v[1] / d, v[2] / d];
  }

  function geometry(detail) {
    const out = [];
    // p = position, n = normal. Blend bevels into the adjacent panel.
    function quad(a, b, c, d, m, facing, u0, u1, v0, v1) {
      const face = norm3(cross3(sub3(b.p, a.p), sub3(d.p, a.p)));
      if (face[0] * facing[0] + face[1] * facing[1] + face[2] * facing[2] < 0) {
        for (let i = 0; i < 3; i++) face[i] *= -1;
      }
      const put = (q, u, v) => {
        const n = norm3(face.map((f, i) => (q.n ? f * 0.36 + q.n[i] * 0.64 : f)));
        out.push(...q.p, ...n, m, u, v);
      };
      put(a, u0, v0);
      put(b, u1, v0);
      put(c, u1, v1);
      put(c, u1, v1);
      put(d, u0, v1);
      put(a, u0, v0);
    }
    // A station defines depth, vertical offset, width, height and the
    // finish of the segment immediately behind the station.
    function loft(x, stations, sides = detail ? 28 : 12) {
      function point(row, a, dr) {
        const [z, y, r, h] = row;
        const sn = sin(a),
          cs = cos(a);
        return { p: [x + r * sn, y + h * cs, z], n: dr ? null : norm3([sn * h, cs * r, 0]) };
      }
      for (let j = 1; j < stations.length; j++) {
        const a = stations[j - 1],
          b = stations[j];
        const cap = abs(a[0] - b[0]) < 0.032;
        for (let k = 0; k < sides; k++) {
          const p = (tau * k) / sides,
            q = (tau * (k + 1)) / sides;
          const s = sin((p + q) * 0.5),
            c = cos((p + q) * 0.5);
          const metal = typeof a[4] === "function" ? a[4](c, s, k) : a[4];
          const face = cap ? [0, 0, a[2] > b[2] ? 1 : -1] : [s, c, 0];
          quad(
            point(a, p, cap),
            point(a, q, cap),
            point(b, q, cap),
            point(b, p, cap),
            metal,
            face,
            k / sides,
            (k + 1) / sides,
            a[0],
            b[0],
          );
        }
      }
    }
    // Long spine, armored ventral keel and the inset seams along its flanks.
    const dorsal = (c) => (c < -0.33 ? hull : c < -0.04 ? alloy : c < 0.17 ? brass : ceramic);
    const seam = (c) => (c < 0.2 ? hull : alloy);
    loft(0, [
      [-5.2, -0.19, 0.002, 0.002, brass],
      [-4.83, -0.13, 0.16, 0.102, alloy],
      [-4.7, -0.11, 0.212, 0.146, dorsal],
      [-3.38, -0.014, 0.6, 0.38, dorsal],
      [-2.57, 0.025, 0.712, 0.463, seam],
      [-2.54, 0.026, 0.723, 0.465, dorsal],
      [-1.1, 0.045, 0.94, 0.59, dorsal],
      [-0.35, 0.04, 0.97, 0.63, seam],
      [-0.318, 0.04, 0.971, 0.633, dorsal],
      [0.46, 0.07, 1.028, 0.622, dorsal],
      [1.32, 0.079, 0.89, 0.57, seam],
      [1.37, 0.082, 0.883, 0.559, dorsal],
      [1.92, 0.042, 0.697, 0.432, brass],
      [1.995, 0.041, 0.665, 0.409, hull],
      [2.08, 0.019, 0.618, 0.39, alloy],
      [2.14, 0.019, 0.575, 0.341, hull],
      [2.15, 0.018, 0.12, 0.05, hull],
      [2.15, 0.018, 0, 0, hull],
    ]);
    // The cockpit sits in a dark gasket beneath a thin champagne canopy frame.
    function canopy(offset, m) {
      loft(
        0,
        [
          [-3.64 + offset, 0.188, 0.033, 0.03, m],
          [-3.14, 0.302 + offset, 0.308, 0.253, m],
          [-2.26, 0.413 + offset, 0.522, 0.473, m],
          [-1.59, 0.463 + offset, 0.592, 0.546, m],
          [-1.08, 0.465 + offset, 0.609, 0.572, m],
          [-0.47, 0.466 + offset, 0.582, 0.53, m],
          [-0.18, 0.503 + offset, 0.518, 0.443, m],
          [0.21, 0.525 + offset, 0.413, 0.338, m],
          [0.65, 0.561 + offset, 0.198, 0.18, m],
          [0.85, 0.57 + offset, 0.02, 0.02, m],
        ],
        detail ? 36 : 14,
      );
    }
    canopy(0, hull);
    canopy(0.032, brass);
    canopy(0.071, windowGlass);
    // The back of the canopy flows into a forked dorsal cowl.
    loft(0, [
      [-0.56, 0.85, 0.36, 0.126, brass],
      [-0.473, 0.833, 0.488, 0.238, hull],
      [-0.378, 0.818, 0.563, 0.274, ceramic],
      [0.12, 0.754, 0.598, 0.302, ceramic],
      [0.65, 0.607, 0.578, 0.286, hull],
      [0.699, 0.598, 0.564, 0.279, ceramic],
      [1.15, 0.482, 0.465, 0.208, ceramic],
      [1.8, 0.323, 0.267, 0.139, brass],
      [1.985, 0.25, 0.135, 0.108, hull],
      [2.04, 0.22, 0.01, 0.01, hull],
    ]);
    // Three horizontal light bars in the central tail recess.
    for (let j = -1; j <= 1; j++) {
      const y = 0.045 + j * 0.109,
        w = j === 0 ? 0.446 : 0.34;
      loft(
        0,
        [
          [2.12, y, w, 0.029, alloy],
          [2.167, y, w, 0.031, plasma],
          [2.17, y, 0.001, 0.001, plasma],
        ],
        12,
      );
    }

    for (const dir of [-1, 1]) {
      // Each wing profile is [span, leading z, trailing z, elevation, thickness].
      // Chord stations form a cambered top, rolled leading edge and bevelled underside.
      function foils(rows, section) {
        function vertex(i, j) {
          const [x, front, back, y, h] = rows[i],
            [u, depth] = section[j];
          return { p: [dir * x, y + h * depth, front + (back - front) * u] };
        }
        for (let i = 0; i < rows.length - 1; i++) {
          for (let j = 0; j < section.length - 1; j++) {
            const [u, depth, m] = section[j],
              nextU = section[j + 1][0];
            const finish = typeof m === "function" ? m(i, j) : m;
            quad(
              vertex(i, j),
              vertex(i + 1, j),
              vertex(i + 1, j + 1),
              vertex(i, j + 1),
              finish,
              [0, nextU - u, -(section[j + 1][1] - depth)],
              rows[i][0],
              rows[i + 1][0],
              u,
              nextU,
            );
          }
        }
      }
      // Full-width ventral spars are visible between independently faired feathers.
      foils(
        [
          [0.44, -3.58, 1.57, -0.03, 0.338],
          [1.19, -2.06, 1.657, -0.105, 0.314],
          [1.73, -1.42, 1.57, -0.15, 0.268],
          [2.63, -0.42, 1.68, -0.08, 0.196],
          [3.41, 0.398, 1.975, 0.009, 0.147],
          [4.092, 1.128, 2.384, 0.172, 0.089],
          [4.56, 1.703, 2.76, 0.309, 0.064],
          [4.94, 2.68, 2.759, 0.628, 0.004],
        ],
        [
          [0, 0, hull],
          [0.17, 1, alloy],
          [0.56, 0.9, hull],
          [0.85, 0.41, brass],
          [0.9, 0.21, hull],
          [0.993, -0.037, plasma],
          [1, -0.21, hull],
          [0.38, -1, hull],
          [0, 0, hull],
        ],
      );
      const stripe = (i) => (i === 6 ? brass : i === 7 ? hull : i === 8 ? frost : ceramic);
      foils(
        [
          [0.41, -3.52, 0.31, 0.119, 0.242],
          [0.84, -2.982, 0.952, 0.139, 0.344],
          [1.402, -2.021, 1.23, 0.084, 0.31],
          [2.16, -1.228, 1.16, 0.056, 0.294],
          [2.74, -0.62, 1.073, 0.013, 0.253],
          [3.19, -0.115, 1.281, 0.026, 0.208],
          [3.435, 0.128, 1.465, 0.067, 0.181],
          [3.59, 0.3, 1.602, 0.117, 0.172],
          [3.657, 0.365, 1.662, 0.136, 0.17],
          [3.765, 0.479, 1.754, 0.15, 0.158],
          [4.19, 0.985, 2.126, 0.238, 0.132],
          [4.586, 1.546, 2.528, 0.408, 0.106],
          [4.82, 1.995, 2.756, 0.622, 0.079],
          [4.962, 2.502, 2.882, 0.791, 0.035],
          [5.01, 2.876, 2.906, 0.872, 0.003],
        ],
        [
          [0, -0.2, brass],
          [0.054, 0.56, ceramic],
          [0.23, 1, stripe],
          [0.625, 0.866, stripe],
          [0.714, 0.763, hull],
          [0.738, 0.721, brass],
          [0.808, 0.618, alloy],
          [0.962, 0.314, hull],
          [1, -0.14, hull],
          [0.71, -0.636, panel],
          [0.265, -1, hull],
          [0.049, -0.67, hull],
          [0, -0.2, hull],
        ],
      );
      foils(
        [
          [1.279, 0.891, 2.042, 0.052, 0.22],
          [1.914, 0.78, 1.712, 0.044, 0.17],
          [2.45, 0.734, 1.666, 0.042, 0.142],
          [2.865, 0.856, 1.814, 0.077, 0.119],
          [3.355, 1.234, 2.1, 0.101, 0.102],
          [3.81, 1.693, 2.49, 0.195, 0.092],
          [4.263, 2.139, 2.913, 0.338, 0.057],
          [4.77, 2.523, 3.306, 0.42, 0.031],
          [4.889, 3.283, 3.4, 0.449, 0.004],
        ],
        [
          [0, 0, hull],
          [0.15, 0.753, panel],
          [0.495, 1, ceramic],
          [0.836, 0.533, brass],
          [0.906, 0.31, hull],
          [0.944, 0.203, plasma],
          [0.995, 0.08, alloy],
          [1, -0.245, hull],
          [0.418, -1, hull],
          [0, 0, hull],
        ],
      );
      // Twin swept stabilizers with sharply raked gold caps.
      foils(
        [
          [1.43, -0.226, 1.528, 0.473, 0.097],
          [1.636, 0.505, 1.683, 0.838, 0.082],
          [1.814, 1.082, 1.883, 1.162, 0.051],
          [1.865, 1.295, 1.941, 1.235, 0.041],
          [2.043, 2.019, 2.115, 1.439, 0.007],
        ],
        [
          [0, -0.278, brass],
          [0.122, 0.67, (i) => (i === 2 ? brass : ceramic)],
          [0.478, 1, alloy],
          [0.67, 0.84, panel],
          [0.92, 0.423, plasma],
          [1, -0.14, hull],
          [0.523, -1, panel],
          [0, -0.278, hull],
        ],
      );

      // Armour, air intake slots and the bell of each ion drive.
      const x = dir * 1.273;
      const nacelle = (c) => (c > 0.32 ? ceramic : c > 0.09 ? brass : c > -0.35 ? alloy : hull);
      loft(x, [
        [-2.244, 0.128, 0.03, 0.028, brass],
        [-1.957, 0.145, 0.193, 0.15, nacelle],
        [-0.816, 0.124, 0.482, 0.423, alloy],
        [-0.768, 0.12, 0.5, 0.429, nacelle],
        [0.064, 0.069, 0.59, 0.574, (c) => (c > 0.66 ? hull : nacelle(c))],
        [0.405, 0.048, 0.631, 0.601, nacelle],
        [1.035, 0.04, 0.679, 0.604, brass],
        [1.133, 0.039, 0.681, 0.602, hull],
        [1.246, 0.032, 0.68, 0.596, nacelle],
        [1.858, 0.022, 0.617, 0.518, hull],
        [1.945, 0.012, 0.587, 0.501, alloy],
        [2.097, 0.012, 0.559, 0.458, hull],
        [2.201, 0.012, 0.557, 0.446, brass],
        [2.242, 0.012, 0.551, 0.439, hull],
        [2.248, 0.012, 0.461, 0.356, plasma],
        [2.25, 0.012, 0.416, 0.314, hull],
        [2.185, 0.012, 0.379, 0.258, alloy],
        [2.202, 0.012, 0.31, 0.209, plasma],
        [2.196, 0.012, 0.018, 0.013, plasma],
      ]);
      if (detail) {
        // Small inlaid accents catch the sun as the craft banks.
        for (let j = 0; j < 4; j++) {
          const z = 0.098 + j * 0.083;
          loft(
            x,
            [
              [z, 0.634, 0.258, 0.023, alloy],
              [z + 0.032, 0.64, 0.259, 0.033, hull],
              [z + 0.035, 0.641, 0.218, 0.019, plasma],
              [z + 0.038, 0.642, 0.001, 0.001, plasma],
            ],
            12,
          );
        }
      }
    }
    return new Float32Array(out);
  }

  // Layered lighting. A reflected horizon and two long soft lights move across
  // the brushed metal and canopy as the pilot banks.
  const shadowSpace = `
    const vec3 L=normalize(vec3(-.61,.82,-.25));
    vec3 shadowCoord(vec3 p){
      vec3 ex=normalize(cross(L,vec3(0.,0.,1.)));
      return vec3(dot(p,ex),dot(p,cross(L,ex)),-dot(p,L))/6.5;
    }`;
  const shipVertex = `#version 300 es
    layout(location=0) in vec3 aPoint;
    layout(location=1) in vec3 aNormal;
    layout(location=2) in float aSurface;
    layout(location=3) in vec2 aUV;
    uniform mat3 rot;
    uniform vec4 screen;
    out vec3 n, eye, obj;
    out vec2 uv;
    flat out int m;
    void main(){
      vec3 p=rot*aPoint;
      obj=aPoint;
      n=rot*aNormal;
      eye=vec3(0.,0.,16.)-p;
      uv=aUV;
      m=int(aSurface+.5);
      gl_Position=vec4(screen.xy*eye.z+screen.zw*p.xy,-p.z,eye.z);
    }`;
  const shipFragment = `#version 300 es
    precision highp float;
    in vec3 n,eye,obj;
    in vec2 uv;
    flat in int m;
    uniform vec3 ambient;
    uniform float power;
    uniform highp sampler2DShadow depthMap;
    ${shadowSpace}
    out vec4 frag;
    float sat(float x) {return clamp(x,0.,1.);}
    float hash(vec2 st){
      vec3 p=fract(st.xyx*vec3(.1031,.103,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float seam(float dist,float width){
      float d=max(.001,fwidth(dist)*.58);
      return 1.-smoothstep(width-d,width+d,abs(dist));
    }
    float penumbra(vec3 p,vec3 normal){
      vec3 uv=.5+.5*shadowCoord(p+.018*normal+.014*L);
      vec2 delta=vec2(1.26/768.,0.);
      float shadow=texture(depthMap,uv);
      shadow+=texture(depthMap,uv+delta.xyy);
      shadow+=texture(depthMap,uv-delta.xyy);
      shadow+=texture(depthMap,uv+delta.yxy);
      shadow+=texture(depthMap,uv-delta.yxy);
      return shadow*.20;
    }
    void main(){
      vec3 N=normalize(n);
      vec3 V=normalize(eye);
      vec3 R=reflect(-V,N);

      vec3 F=normalize(vec3(1.,.42,.4));
      float ndl=dot(N,L);
      float rim=pow(1.-sat(dot(N,V)),3.);
      float shine=pow(sat(dot(R,L)),34.);
      float sun=pow(sat(dot(R,L)),280.);
      float reflection=smoothstep(-.07,.05,R.y);
      float strip=exp(-abs(R.y-.082)*15.)*smoothstep(-.88,-.12,R.x);
      vec3 warm=vec3(1.,.847,.602),cool=vec3(.4,.826,1.);
      vec3 env=mix(vec3(.033,.067,.125),vec3(.37,.49,.59),reflection);
      env+=warm*strip+vec3(.04,.32,.53)*exp(-abs(R.y+.68)*18.);
      env+=smoothstep(.56,.69,R.x)*vec3(.27,.49,.61)*(.14+.94*reflection);
      float shadow=penumbra(vec3(0.,0.,16.)-eye,N);
      vec3 ambientKey=vec3(.092,.143,.259)+ambient*.071;
      vec3 light=ambientKey+vec3(1.13,1.028,.897)*max(0.,ndl)*shadow+vec3(.081,.185,.297)*sat(dot(N,F));
      vec3 albedo=vec3(.97,.946,.86);
      vec3 spec=vec3(.08);
      float gloss=.38;
      if(m==1){albedo=vec3(.018,.029,.049);spec=vec3(.074,.09,.104);gloss=.126;}
      if(m==2){albedo=vec3(.86,.415,.093);spec=vec3(.757,.424,.17);gloss=1.;}
      if(m==3){albedo=vec3(.003,.018,.038);spec=vec3(.053,.433,.472);gloss=1.;}
      if(m==5){albedo=vec3(.117,.151,.184);spec=vec3(.42,.48,.55);gloss=.83;}
      if(m==6){albedo=vec3(.038,.347,.403);spec=vec3(.208,.478,.487);gloss=.68;}
      if(m==7){albedo=vec3(.043,.067,.098);spec=vec3(.14,.16,.174);gloss=.29;}
      float shade=1.;
      // Contact shadow below the cowl, engine housings and stabilizers.
      float x=abs(obj.x),y=obj.y,z=obj.z;
      float side=smoothstep(.24,.38,x);
      float occlusion=exp(-6.*abs(x-.706))*smoothstep(-3.,-1.1,z);
      occlusion+=smoothstep(.0,.86,z)*exp(-3.1*abs(x-1.92));
      shade-=sat(occlusion)*.81*(1.-smoothstep(.12,.58,y))*side;
      shade-=.44*(1.-smoothstep(-.23,.08,y));
      float shoulder=abs(length(vec2(x-1.27,y-.015))-.62);
      shade*=1.-.62*exp(-6.4*shoulder)*smoothstep(1.68,1.95,x);
      float slot=smoothstep(.31,.74,y)*smoothstep(-.72,.44,z);
      shade*=1.-.55*exp(-10.*abs(x-.784))*slot;
      shade*=1.-.64*exp(-9.6*abs(x-1.56))*smoothstep(.18,.55,z)*(1.-smoothstep(.55,.77,y));
      vec3 col=(albedo*light+spec*env)*max(.12,shade);
      col+=warm*(.54*shine+sun*1.03)*gloss*shadow;
      col+=(cool*pow(sat(dot(R,F)),25.)*.87+warm*max(0.,ndl+.18)*rim*.8)*gloss;
      col+=rim*(warm*sat(-N.x)*.72*shadow+cool*sat(N.x)*.57);
      if(m==3){
        col+=vec3(.00,.18,.24)*rim;
        col+=vec3(.179,.371,.466)*seam(R.y-.3,.005);
        float rail=seam(z+1.135+.55*x*x,.013);
        col*=1.-.8*rail;
        col+=vec3(.72,.99,1.)*.58*exp(-abs(R.y-.112)*25.);
        col+=warm*.88*shadow*pow(sat(dot(R,normalize(vec3(-1.,.615,.08)))),13.);
      }
      if(m==0){
        // Lap joints, longitudinal inlays and individually fastened hatches.
        float joint=0.;
        if(x<.62 && y>.364 && z>-.442){
          float spine=x+z*.11;
          float inlay=seam(spine-.29,.107)*smoothstep(-.44,-.388,z);
          float piping=seam(spine-.212,.016);
          col*=mix(vec3(1.),vec3(.076,.129,.22),inlay);
          col+=piping*vec3(.64,.34,.04);
          joint=seam(spine-.416,.009);
          joint+=seam(z-.08+.22*x,.01);
          col+=vec3(.137,.563,.736)*seam(x,.023)*(1.-smoothstep(-.175,.883,z));
          if(z>.44&&z<1.66&&x<.13)
            col*=1.-.7*seam(fract(z*6.7)-.5,.156);
        }else if(x>.834&&x<1.93){
          float edge=abs(fract(uv.x+.5)-.5);
          float recess=seam(edge-.142,.036)*smoothstep(-1.08,.13,z);
          col*=1.-.853*recess;
          col+=vec3(.062,.691,.874)*seam(edge-.158,.006)*step(0.,z);
          joint+=seam(z+.223+.32*edge,.008);
          joint+=seam(z-1.67+1.14*edge,.008);
          float screw=length(vec2(fract(uv.x*34.)-.5,(z-1.24)*4.2));
          joint+=seam(screw,.099);
        }
        if(x>1.93 && abs(z)<2.63){
          joint+=seam(uv.y-.256,.006);
          joint+=seam(uv.y-.624,.004);
          float rivet=length(vec2(fract(uv.x*5.6)-.5,(uv.y-.56)*6.3));
          joint+=seam(rivet,.074);
        }
        col*=1.-.67*sat(joint);
      }
      if(m==4){
        col=mix(vec3(.012,.758,.92),vec3(.74,1.,1.),power*.63);
        if(z>2.19&&x<1.91&&abs(x-1.273)<.31) col+=vec3(.71,.35,.26);
      }
      if((m==1 || m==5)&&abs(x-1.273)<.6&&z>1.89) {
        col*=.687+.313*smoothstep(.02,.32,fract(uv.x*22.));
        col+=vec3(.016,.142,.21)*power;
      }
      if(m==0 && x>2.17 && x<3.282 && uv.y<.667){
        // Flight markings and the seams between the flight control panels.
        float edge=abs(fract(uv.x*2.+.087*uv.y)-.5);
        float w=fwidth(uv.x);
        col*=.52+.48*smoothstep(0.,.018+w*.46,edge);
        float marks=fract(uv.x*12.);
        if(uv.x>2.6 && uv.x<2.916 && marks<.52 && uv.y>.34 && uv.y<.50)col*=vec3(.116,.187,.233);
      }
      // Small folded arrow insignia on the wings.
      if(x>2.038&&x<2.642&&m==0&&y>.16){
        vec2 q=vec2((x-2.393)*2.,(uv.y-.413)*3.2);
        float arrow=seam(abs(q.x)-.553*q.y-.146,.063)*step(q.y,.24);
        col=mix(col,.055*col+vec3(.01,.037,.081),arrow);
        col+=vec3(.035,.208,.227)*seam(length(q-vec2(.0,.164)),.055);
      }
      if(m!=4){
        vec3 high=max(vec3(0.),col-.707);
        col=(col-high)+.301*(1.-exp(-high*3.33));
      }
      float grain=hash(floor(vec2((x+z)*200.,(y+z)*380.)))-.5;
      col+=grain*(m==2?.064:.021);
      frag=vec4(max(vec3(0.),col),1.);
    }`;
  const fxVertex = `#version 300 es
    layout(location=0) in vec2 pos;
    layout(location=1) in vec2 aUV;
    layout(location=2) in vec4 tint;
    out vec2 uv;
    out vec4 light;
    void main(){uv=aUV;light=tint;gl_Position=vec4(pos,0.,1.);}`;
  const fxFragment = `#version 300 es
    precision highp float;
    in vec2 uv;
    in vec4 light;
    out vec4 frag;
    void main(){
      float d=length(uv);
      float halo=exp(-d*d*5.)*(1.-smoothstep(.75,1.,d));
      frag=vec4(light.rgb*light.w,light.w*.78)*halo;
    }`;

  function gpuRenderer(gl) {
    function link(v, f) {
      const p = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      return p;
    }
    function attrib(sizes, usage, array) {
      const vao = gl.createVertexArray(),
        buf = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, array, usage);
      let offset = 0;
      const stride = sizes.reduce((a, b) => a + b) * 4;
      sizes.forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset);
        offset += n * 4;
      });
      gl.bindVertexArray(null);
      return { vao, buf };
    }
    const model = link(shipVertex, shipFragment),
      fx = link(fxVertex, fxFragment);
    // A single orthographic depth pass lets winglets and the cabin cast real
    // shadows across the hull instead of baking light into the mesh.
    const caster = link(
      `#version 300 es
      layout(location=0) in vec3 point;
      uniform mat3 rot;
      ${shadowSpace}
      void main(){gl_Position=vec4(shadowCoord(rot*point),1.);}`,
      `#version 300 es
      precision highp float;
      void main(){}`,
    );
    const casterRot = gl.getUniformLocation(caster, "rot");
    const depth = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, 768, 768);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const shadow = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadow);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const data = geometry(true);
    const mesh = attrib([3, 3, 1, 2], gl.STATIC_DRAW, data);
    const stream = attrib([2, 2, 4], gl.DYNAMIC_DRAW, 8 * 8192 * 4);
    const loc = {};
    for (const name of ["screen", "rot", "ambient", "power"]) loc[name] = gl.getUniformLocation(model, name);
    return function render(t) {
      const { w, h, x, y, k, rot, power, ambient } = t;
      gl.bindVertexArray(mesh.vao);
      gl.enable(gl.DEPTH_TEST);
      gl.viewport(0, 0, 768, 768);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(caster);
      gl.uniformMatrix3fv(casterRot, false, rot);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(model);
      gl.uniform4f(loc.screen, (2 * x) / w - 1, 1 - (2 * y) / h, (32 * k) / w, (32 * k) / h);
      gl.uniformMatrix3fv(loc.rot, false, rot);
      gl.uniform3fv(loc.ambient, ambient);
      gl.uniform1f(loc.power, power);
      gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(fx);
      gl.bindVertexArray(stream.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, stream.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, effects, 0, cursor);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, cursor / 8);
      gl.disable(gl.BLEND);
    };
  }

  const rotate = (r, x, y, z) => [
    r[0] * x + r[3] * y + r[6] * z,
    r[1] * x + r[4] * y + r[7] * z,
    r[2] * x + r[5] * y + r[8] * z,
  ];
  function projectShip(t, x, y, z) {
    const p = rotate(t.rot, x, y, z),
      depth = 16 - p[2];
    return [t.x + (p[0] * 16 * t.k) / depth, t.y - (p[1] * 16 * t.k) / depth, depth];
  }

  // CPU depth-buffered version of the same lofts for browsers without WebGL.
  function cpuRenderer(ctx) {
    const data = geometry(false);
    const layer = document.createElement("canvas"),
      c = layer.getContext("2d");
    let image, depth;
    const paint = [
      [237, 232, 217],
      [14, 23, 34],
      [241, 166, 63],
      [13, 85, 104],
      [120, 248, 255],
      [106, 122, 142],
      [18, 126, 148],
      [29, 42, 63],
      [255, 203, 139],
    ];
    return function render(t) {
      const { w, h, x, y, k, rot } = t;
      ctx.setTransform(ctx.canvas.width / w, 0, 0, ctx.canvas.height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const size = min(1120, Math.ceil(21 * k)),
        radius = size >> 1;
      if (layer.width !== size || !image) {
        layer.width = layer.height = size;
        image = c.createImageData(size, size);
        depth = new Float32Array(size * size);
      }
      image.data.fill(0);
      depth.fill(Infinity);
      const local = { rot, x: radius, y: radius, k: size / 16 };
      // Vertex light is interpolated at each pixel with the same barycentric
      // coordinates used for the depth test.
      function lit(j) {
        const n = rotate(rot, data[j + 3], data[j + 4], data[j + 5]);
        const dir = 0.87 * n[1] - 0.537 * n[0] - 0.16 * n[2];
        const sun = 0.72 * n[1] - 0.42 * n[0] + 0.55 * n[2];
        const highlight = data[j + 6] === 3 ? 0.661 * (1 - abs(0.72 - n[2])) : 0;
        const base = 0.268 + max(0, dir) * 0.716;
        return base + 0.52 * Math.pow(max(0, sun), 24) + highlight;
      }
      for (let i = 0; i < data.length; i += 27) {
        const [ax, ay, az] = projectShip(local, data[i], data[i + 1], data[i + 2]);
        const [bx, by, bz] = projectShip(local, data[i + 9], data[i + 10], data[i + 11]);
        const [cx, cy, cz] = projectShip(local, data[i + 18], data[i + 19], data[i + 20]);
        const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (abs(area) < 0.0001) continue;
        const m = data[i + 6],
          color = paint[m];
        const sa = lit(i),
          sb = lit(i + 9),
          sc = lit(i + 18);
        for (let py = max(0, Math.ceil(min(ay, by, cy))); py <= min(size - 1, max(ay, by, cy)); py++) {
          for (let px = max(0, Math.ceil(min(ax, bx, cx))); px <= min(size - 1, max(ax, bx, cx)); px++) {
            const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / area;
            const v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / area;
            if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
            const id = py * size + px,
              d = u * az + v * bz + (1 - u - v) * cz;
            if (d >= depth[id]) continue;
            depth[id] = d;
            let s = m === 4 ? 1 : u * sa + v * sb + (1 - u - v) * sc;
            const x = abs(u * data[i] + v * data[i + 9] + (1 - u - v) * data[i + 18]);
            const y = u * data[i + 1] + v * data[i + 10] + (1 - u - v) * data[i + 19];
            const z = u * data[i + 2] + v * data[i + 11] + (1 - u - v) * data[i + 20];
            if (m === 0 && x < 0.652 && y > 0.36 && z > -0.442 && abs(x + 0.11 * z - 0.29) < 0.1) s *= 0.117;
            if (m === 0 && x > 2.21 && z < 1.46 && abs(((x + 0.078 * z) % 0.51) - 0.25) < 0.014) s *= 0.32;
            const sky = max(0, 1 - s);
            image.data[id * 4] = color[0] * s;
            image.data[id * 4 + 1] = color[1] * s + sky * 12;
            image.data[id * 4 + 2] = color[2] * s + sky * 29;
            image.data[id * 4 + 3] = 255;
          }
        }
      }
      c.putImageData(image, 0, 0);
      ctx.drawImage(layer, x - k * 8, y - k * 8, k * 16, k * 16);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < cursor; i += 48) {
        const x0 = ((1 + effects[i]) * w) / 2,
          y0 = ((1 - effects[i + 1]) * h) / 2;
        const dx = ((effects[i + 8] - effects[i]) * w) / 4,
          dy = ((effects[i + 1] - effects[i + 9]) * h) / 4;
        const ex = ((effects[i + 16] - effects[i + 8]) * w) / 4,
          ey = ((effects[i + 9] - effects[i + 17]) * h) / 4;
        const color = Array.from(effects.subarray(i + 4, i + 7), (v) => Math.round(min(1, v) * 255)).join(
          ",",
        );
        ctx.save();
        ctx.transform(dx, dy, ex, ey, x0 + dx + ex, y0 + dy + ey);
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        glow.addColorStop(0, "rgba(" + color + "," + min(1, effects[i + 7]) + ")");
        glow.addColorStop(0.5, "rgba(" + color + "," + min(1, effects[i + 7] * 0.26) + ")");
        glow.addColorStop(1, "rgba(" + color + ",0)");
        ctx.fillStyle = glow;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "source-over";
    };
  }

  const effects = new Float32Array(8192 * 8);
  let cursor = 0;
  function paintLight(t, x, y, dx, dy, r, g, b, a, angle = 0) {
    if (a < 0.003 || cursor + 48 > effects.length) return;
    const s = sin(angle),
      c = cos(angle);
    function corner(u, v) {
      effects[cursor++] = (2 * (x + u * dx * c - v * dy * s)) / t.w - 1;
      effects[cursor++] = 1 - (2 * (y + u * dx * s + v * dy * c)) / t.h;
      effects[cursor++] = u;
      effects[cursor++] = v;
      effects[cursor++] = r;
      effects[cursor++] = g;
      effects[cursor++] = b;
      effects[cursor++] = a;
    }
    corner(-1, -1);
    corner(1, -1);
    corner(1, 1);
    corner(1, 1);
    corner(-1, 1);
    corner(-1, -1);
  }
  function tails(t, velocity, boost, bank, time, hero) {
    const { power, rot, k, ambient, w, h } = t;
    cursor = 0;
    const gain = max(0, min(1, rot[8] * 2.7));
    for (const d of [-1, 1]) {
      const [x, y] = projectShip(t, d * 1.273, 0.012, 2.245);
      const [tx, ty] = projectShip(t, d * 1.273, 0.012, 2.845);
      const angle = Math.atan2(max(ty - y, 0.024 * k), tx - x);
      const extent = k * (hero ? 4.98 : 1.44 + 5 * velocity + 4 * boost);
      const steps = hero ? 40 : 30;
      // Elliptical shards of ionised gas form a ribbon swept by the bank.
      for (let i = steps - 1; i >= 0; i--) {
        const a = i / steps;
        const u = x + extent * a * cos(angle) - bank * k * a * a * 2.2;
        const v = y + extent * a * sin(angle);
        const q = (1 - a) ** 2,
          pulse = 1 + sin(a * 31 - time * 19 + d) * 0.1;
        const size = (0.46 - 0.342 * a) * k * pulse;
        const cone = Math.atan2(extent * sin(angle), extent * cos(angle) - 4.4 * bank * k * a);
        const cells = 1 + boost * 0.58 * cos(a * 54 - time * 4) * q;
        const axis = (extent / steps) * 3.3;
        const hot = (0.38 + 0.62 * power) * gain * q;
        paintLight(t, u, v, axis, size * 2.28, 0.052, 0.558, 1, 0.143 * hot, cone);
        paintLight(t, u, v, axis, size, 0.08, 1, 1, 0.362 * hot * cells, cone);
        paintLight(t, u, v, axis, size * 0.36, 0.808, 1, 1, 0.496 * hot * cells, cone);
      }
      paintLight(t, x, y, 2.12 * k, 1.72 * k, 0.027, 0.669, 1, 0.53 * power * gain);
      paintLight(t, x, y, 1.785 * k, 0.054 * k, 0.32, 0.83, 1, 0.93 * power * gain);
      paintLight(t, x, y, 0.715 * k, 0.42 * k, 0.86, 1, 1, gain * (0.348 + 0.65 * power));
      const [a, b] = projectShip(t, d * 4.886, 0.441, 3.36);
      const [l, m] = projectShip(t, d * 4.886, 0.441, 3.867);
      const spark = 0.57 + 0.42 * Math.pow(max(0, cos(time * 2.5)), 12);
      paintLight(t, a, b, 0.474 * k, 0.412 * k, 0.012, 0.83, 1, spark * gain);
      paintLight(t, a, b, 0.16 * k, 0.11 * k, 0.83, 1, 1, spark);
      if (!hero) {
        const wingAngle = Math.atan2(m - b, l - a);
        const width = 1 + velocity * 2.6 + boost * 2.1;
        if (boost > 0.02) {
          for (let j = 0; j < 22; j++) {
            const q = j / 22;
            const bend = (PI / 2 - wingAngle) * 0.42;
            const direction = wingAngle + bend * q;
            const tx = a + cos(direction) * q * k * 8 - bank * q * q * k;
            const ty = b + sin(direction) * q * k * 8;
            const angle = Math.atan2(
              sin(direction) + bend * q * cos(direction),
              cos(direction) - bend * q * sin(direction) - bank * q * 0.25,
            );
            const length = 0.92 * k * (1 - 0.21 * q);
            paintLight(t, tx, ty, length, k * 0.13, 0.028, 0.81, 1, boost * 0.26 * (1 - q), angle);
            paintLight(
              t,
              tx,
              ty,
              length,
              max(1.32, k * 0.048),
              0.544,
              0.952,
              1,
              boost * 0.64 * (1 - q),
              angle,
            );
          }
        }
        paintLight(
          t,
          a + cos(wingAngle) * k * width * 0.62,
          b + sin(wingAngle) * k * width * 0.62,
          k * width,
          0.074 * k,
          0.27,
          0.88,
          1,
          power * 0.67 * (1 - boost),
          wingAngle,
        );
      }
    }
    // Streaming motes at the edge of the field during acceleration.
    if (hero || velocity < 0.02) return;
    for (let i = 0; i < 69; i++) {
      const phase = (i * 0.673719 + motePhase) % 1;
      const a = i * 34.123;
      const x = cos(a) * w * 0.68,
        y = sin(a) * h * 0.68;
      const pos = 0.19 + phase * 0.82;
      const intensity = sin(phase * PI) * (0.052 * velocity + 0.296 * boost);
      paintLight(
        t,
        w * 0.5 + x * pos,
        h * 0.5 + y * pos,
        (0.032 + 0.132 * boost) * hypot(x, y) * pos,
        1.47,
        0.62 + 0.33 * ambient[0],
        0.911,
        1,
        intensity,
        Math.atan2(y, x),
      );
    }
  }
  let output,
    draw,
    motePhase = 0,
    rollAngle = 0,
    pitchAngle = 0,
    speed = 0,
    thrust = 0,
    shown = false,
    lastHero;
  function mount() {
    output = document.getElementById("ship");
    if (!output) return;
    const gl = output.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
    if (gl) {
      try {
        draw = gpuRenderer(gl);
        output.addEventListener("webglcontextlost", (ev) => ev.preventDefault());
        output.addEventListener("webglcontextrestored", () => {
          draw = gpuRenderer(gl);
        });
        return;
      } catch (error) {
        console.warn("Using the software ship renderer.", error);
        const backup = output.cloneNode(false);
        output.replaceWith(backup);
        output = backup;
      }
    }
    const ctx = output.getContext("2d");
    if (ctx) draw = cpuRenderer(ctx);
  }
  return function paintShip({
    dt = 1 / 60,
    time = 0,
    bank = 0,
    pitch = 0,
    speed: targetSpeed = 0,
    boost = false,
    world = -1,
    visible = true,
    hero = false,
    x = hero ? 0.62 : 0.5,
    y = hero ? 0.68 : 0.72,
    width,
    scale = 1,
    opacity = 1,
    yaw,
    roll,
    tilt,
  } = {}) {
    if (!visible || opacity <= 0 || scale <= 0) {
      if (shown) {
        output.style.opacity = "0";
        shown = false;
      }
      return;
    }
    if (!output) mount();
    if (!draw || !W || !H) return;
    const d = min(D || 1, 2, sqrt(2420000 / (W * H)));
    if (output.width !== Math.round(W * d)) output.width = Math.round(W * d);
    if (output.height !== Math.round(H * d)) output.height = Math.round(H * d);
    const ease = lastHero !== hero || !shown ? 1 : 1 - exp(-min(0.08, dt) * 8.8);
    const reduce = typeof reduced !== "undefined" && reduced.matches;
    if (reduce) time = 0;
    shown = true;
    lastHero = hero;
    if (output.style.opacity !== String(opacity)) output.style.opacity = String(opacity);
    const signed = (v) => max(-1, min(1, v || 0));
    speed += (max(0, signed(targetSpeed)) - speed) * ease;
    thrust += (max(0, signed(Number(boost))) - thrust) * ease;
    rollAngle += (signed(bank) - rollAngle) * ease;
    pitchAngle += (signed(pitch) - pitchAngle) * ease;
    motePhase = (motePhase + min(0.08, dt) * (0.3 + 0.41 * speed + 0.45 * thrust)) % 1;
    const a = (roll ?? (hero ? -0.23 : rollAngle * (reduce ? 0.24 : 0.667))) + 0.012 * sin(time * 1.34);
    const b = (yaw ?? (hero ? 0.873 : rollAngle * 0.255)) + 0.019 * sin(time * 0.544);
    const c = -(tilt ?? (hero ? -0.522 : -0.452 - 0.141 * pitchAngle)) + 0.016 * cos(time * 1.21);
    const rx = cos(a),
      ry = sin(a),
      yx = cos(b),
      yy = sin(b),
      tx = cos(c),
      ty = sin(c);
    const rot = [
      rx * yx,
      -ry * tx - rx * yy * ty,
      rx * yy * tx - ry * ty,
      ry * yx,
      rx * tx - ry * yy * ty,
      ry * yy * tx + rx * ty,
      -yy,
      -yx * ty,
      yx * tx,
    ];
    const span = width ?? (hero ? W * 0.45 : min(H * 0.418, max(W * 0.219, min(173, W * 0.425))));
    const k = (span * scale) / 11;
    const tint = (typeof palette !== "undefined" && palette[world]) || [139, 186, 254];
    const t = {
      w: W,
      h: H,
      x: x * W,
      y: y * H + sin(time * 2.24) * k * 0.052,
      k,
      rot,
      ambient: tint.map((v) => v / 255),
      power: hero ? 0.65 : 0.32 + 0.35 * speed + 0.33 * thrust,
    };
    tails(t, reduce ? 0 : speed, reduce ? 0 : thrust, rollAngle, time, hero);
    draw(t);
  };
})();
