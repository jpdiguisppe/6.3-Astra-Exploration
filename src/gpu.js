function createGPU(gl) {
  const ns = String.raw;
  const header = ns`#version 300 es
precision highp float;
precision highp int;
uniform mat3 view;
uniform vec3 eye;
uniform vec2 viewport;
uniform float focal, scale, time;
uniform vec3 warm, amber, bright;
uniform vec3 center, tint, axis;
uniform int kind;
uniform float radius, pulse;
const float PI=3.1415926536;
const float TAU=6.283185307;
vec4 proj(vec3 world){
  vec3 p=(world-eye)*view;
  return vec4(2.*focal*p.xy/viewport,1.0002*p.z-.04,p.z);
}
`;
  function program(vertex, fragment) {
    const program = gl.createProgram();
    for (const [mode, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(mode);
      gl.shaderSource(shader, header + src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    const loc = {};
    return { program, at: (n) => loc[n] ?? (loc[n] = gl.getUniformLocation(program, n)) };
  }
  const boxVert = ns`
uniform vec4 box;
out vec3 ray;
void main(){
  vec2 pos=box.xy+vec2((gl_VertexID&1)==0?-1.:1.,gl_VertexID<2?-1.:1.)*box.zw;
  gl_Position=vec4(pos,0.,1.);
  ray=view*vec3(pos*viewport/(2.*focal),1.);
}`;
  const planet = program(
    boxVert,
    ns`
in vec3 ray;
out vec4 frag;
uniform sampler2D tex;
uniform int pass;
uniform float spin;
vec2 mapping(vec3 n){return vec2(.5+atan(n.x,-n.z)/TAU,.5-asin(clamp(n.y,-1.,1.))/PI);}
vec3 sampleSphere(vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  return textureGrad(tex,uv,dx,dy).rgb;
}
float band(float x){
  float profile=smoothstep(1.18,1.27,x)*(1.-smoothstep(2.05,2.1,x));
  profile*=.31+.69*smoothstep(1.29,1.48,x);
  profile*=1.-.95*smoothstep(1.735,1.756,x)*(1.-smoothstep(1.795,1.81,x));
  profile*=1.-.68*smoothstep(1.926,1.934,x)*(1.-smoothstep(1.94,1.95,x));
  float veins=.78+.086*sin(298.*x)+.06*sin(529.*x)+.1*sin(43.*x)+.07*cos(65.*x);
  return profile*veins;
}
void main(){
  vec3 v=normalize(ray);
  if(pass==0){
    vec2 uv=mapping(v);
    uv.x+=.65;
    vec3 field=sampleSphere(uv);
    float falloff=dot(ray,view[2])/length(ray);
    frag=vec4(field*(.51+.21*falloff),1.);
    return;
  }
  vec3 s=center-eye;
  float d=dot(s,v);
  vec3 across=s-d*v;
  float q=length(across)/radius;
  if(pass==1){
    if(d<=0.)discard;
    gl_FragDepth=.5*(1.0002-.04/max(.02,d*dot(view[2],v)))+.5;
    float h=max(0.,q-1.);
    if(kind<0){
      float a=atan(dot(across,view[1]),dot(across,view[0]));
      float flames=texture(tex,vec2(a/TAU+time*.002,.41+h*.035)).r;
      float flicker=.38+.62*pow(abs(sin(47.*a+sin(18.*a)+2.4*flames)*cos(72.*a+.13*time)),2.);
      float lightshaft=pow(abs(cos(a)),220.)*.22*exp(-.43*h);
      vec3 halo=warm*(.76*exp(-12.*h)+.39*flicker*exp(-3.5*h)+lightshaft);
      halo+=amber*((.46+.17*pulse)*exp(-1.42*h)+.136*exp(-.49*h));
      frag=vec4(halo,1.);
    }else{
      float lit=clamp(dot(normalize(-center),normalize(-across))+.27,.09,1.);
      vec3 rim=mix(tint,bright,.27);
      frag=vec4(rim*(lit*(.26*exp(-22.*h)+.071*exp(-2.4*h))+.052*exp(-1.8*h)+pulse*.46*exp(-1.4*h)),1.);
    }
    return;
  }
  vec3 L=kind<0?vec3(0.,1.,0.):normalize(-center);
  if(pass==3){
    float projN=dot(v,axis);
    if(abs(projN)<.00001)discard;
    float t=dot(s,axis)/projN;
    if(t<.02)discard;
    vec3 a=(t*v-s)/radius;
    float b=length(a);
    if(b>2.11||b<1.18)discard;
    float opacity=band(b);
    float depth=t*dot(v,view[2]);
    gl_FragDepth=1.0001-.02/depth;
    float shadow=mix(1.,smoothstep(.93,1.03,length(cross(a,L))),step(dot(a,L),0.));
    vec3 rock=mix(tint,bright,.48+.18*sin(b*13.));
    frag=vec4(rock*(.3+.8*shadow)*(.83+opacity*.2),opacity*.96);
    return;
  }
  if(q>=1.||d<=0.)discard;
  float front=sqrt(1.-q*q);
  float hit=d-radius*front;
  if(hit<=.02)discard;
  gl_FragDepth=1.0001-.02/(hit*dot(v,view[2]));
  vec3 n=normalize(-across/radius-front*v);
  vec3 east=normalize(cross(axis,vec3(0.,0.,1.)));
  vec3 local=vec3(dot(n,east),dot(n,axis),dot(n,cross(east,axis)));
  vec2 uv=mapping(local);uv.x+=spin;
  vec3 raw=sampleSphere(uv);
  if(kind<0){
    vec3 heat=raw*1.13+warm*(.085+.15*pulse);
    heat=mix(heat,bright,.73*pow(1.-front,3.5));
    frag=vec4(heat,1.);
    return;
  }
  float sun=dot(n,L);
  float lambert=sqrt(max(0.,sun+.041));
  float rings=1.;
  if(kind==4&&abs(dot(axis,L))>.001){
    float t=-dot(n,axis)/dot(L,axis);
    if(t>0.)rings=1.-.76*band(length(n+L*t));
  }
  vec3 day=raw*(.131+.98*lambert*rings)*mix(bright,warm,.19);
  vec3 fill=tint*(.018+.102*(1.-front));
  float fresnel=pow(1.-front,3.);
  vec3 atm=mix(tint,bright,.5)*(.21+.95*smoothstep(-.43,.46,sun))*fresnel;
  float spec=pow(max(0.,dot(n,normalize(L-v))),29.)*.11;
  vec3 light=day+fill+atm+spec*warm+rings*warm*.16*pow(max(0.,sun),6.)*.78;
  light+=pulse*(.15*bright+.33*tint*fresnel);
  frag=vec4(light,1.);
}`,
  );
  const line = program(
    ns`
uniform float angle,widthPx;
out float edge;
out float progress;
vec3 spot(float t){
  if(kind==1)return vec3(t*20.,0.,0.);
  if(kind==2)return center+(view[0]*cos(t*TAU)+view[1]*sin(t*TAU))*radius;
  float a=angle-t*TAU;
  return vec3(cos(a)*radius,0.,sin(a)*radius);
}
void main(){
  float t=float(gl_VertexID/2)/480.;
  float side=(gl_VertexID&1)==0?-1.:1.;
  vec4 clip=proj(spot(t));
  vec3 tangent=(spot(t+.0003)-spot(t-.0003))*view;
  vec2 screenPoint=clip.xy*viewport/(2.*focal);
  vec2 dir=normalize(tangent.xy*clip.w-screenPoint*tangent.z+vec2(.000001));
  clip.xy+=vec2(-dir.y,dir.x)*widthPx*side*clip.w/viewport;
  gl_Position=clip;edge=side;progress=t;
}`,
    ns`
in float edge;
in float progress;
out vec4 frag;
uniform float selected,trackGain;
void main(){
  float x=abs(edge);
  float trail=1.-smoothstep(0.,.19,progress);
  if(kind==0){
    float k=.21+.22*trail+.07*selected;
    float solid=1.-smoothstep(k-.145,k+.155,x);
    float alpha=solid*(.26+trail*.67+selected*.29+.15*pulse);
    alpha+=.15*(1.-x)*trail;
    frag=vec4(mix(tint,bright,.54-.35*trail)*alpha*trackGain,1.);
  }else if(kind==1){
    float amp=(.9*exp(-x*36.)+.24*exp(-x*6.)+.06*(1.-x))*(1.-smoothstep(.89,1.,progress));
    frag=vec4(warm*(1.+pulse*.58)*amp,1.);
  }else frag=vec4(tint*(1.-x)*pulse,1.);
}`,
  );
  const flecks = program(
    ns`
layout(location=0) in vec3 point;
layout(location=1) in vec2 data;
out float alpha;
out float tone;
void main(){
  vec3 world=point;
  if(kind==0)world+=eye;
  if(kind==1){
    float a=time*.032*pow(12.6/length(world),1.5);
    world.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*world.xz;
  }
  vec4 p=proj(world);gl_Position=p;
  float size=data.x;
  if(kind!=0)size=clamp(data.x*focal/max(.001,p.w),.35,kind==1?7.:2.);
  gl_PointSize=scale*(size+1.);
  tone=data.y;
  alpha=kind==0?.63+.25*sin(653.*data.y+time*.51):min(.9,size*.46);
  if(kind==2)alpha*=.48;
}`,
    ns`
in float alpha;
in float tone;
out vec4 frag;
void main(){
  float dist=length(gl_PointCoord-.5)*2.;
  float a=1.-smoothstep(.06,1.,dist);
  frag=vec4(mix(tint,bright,tone)*a*alpha,1.);
}`,
  );
  const rng = seeded(4510),
    points = [];
  for (let i = 0; i < 4600; i++) {
    const t = TAU * rng(),
      y = 2 * rng() - 1,
      rad = 110 * sqrt(1 - y * y);
    points.push(rad * cos(t), y * 110, rad * sin(t), 0.37 + pow(rng(), 7) * 1.64, rng());
  }
  for (let i = 0; i < 3420; i++) {
    const a = rng() * TAU,
      r = 12.71 + (rng() + rng() + rng() - 1.5) * 0.64;
    points.push(r * cos(a), (rng() + rng() - 1) * 0.25, r * sin(a), 0.012 + pow(rng(), 5) * 0.094, rng());
  }
  for (let i = 0; i < 1100; i++)
    points.push((rng() - 0.5) * 64, (rng() - 0.5) * 28, (rng() - 0.5) * 64, 0.013 + rng() * 0.015, rng());
  const vao = gl.createVertexArray(),
    buf = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
  gl.bindVertexArray(null);
  const textures = {};
  function load(index, img) {
    const target = gl.TEXTURE_2D,
      tex = textures[index] ?? (textures[index] = gl.createTexture());
    gl.bindTexture(target, tex);
    gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(target);
  }
  let shader;
  function fl(name, v) {
    gl.uniform1f(shader.at(name), v);
  }
  function int(name, v) {
    gl.uniform1i(shader.at(name), v);
  }
  function v3(name, v) {
    gl.uniform3fv(shader.at(name), v);
  }
  function rgb(name, v) {
    v3(name, gain(v, 1 / 255));
  }
  function setup(s, t) {
    shader = s;
    gl.useProgram(s.program);
    gl.uniformMatrix3fv(s.at("view"), false, [...cam.right, ...cam.up, ...cam.fwd]);
    v3("eye", cam.eye);
    gl.uniform2f(s.at("viewport"), W, H);
    fl("scale", D);
    fl("focal", cam.zoom);
    fl("time", sceneTime);
    rgb("warm", fire);
    rgb("bright", light);
    rgb("amber", orange);
  }
  const spinAxis = [
    [0.1, 0.97, 0.1],
    [-0.29, 0.93, 0.18],
    [0.12, 0.95, 0.16],
    [-0.32, 0.94, -0.08],
    [0.22, 0.96, 0.03],
    [0.36, 0.84, -0.11],
    [0.16, 0.96, 0.32],
  ].map(unit);
  function body(p, pass, t) {
    const reach = p.r * (pass === 1 ? (p.i < 0 ? 9 : 4) : pass === 3 ? 2.12 : 1.001);
    const [x, y, z] = project(p.pos);
    if (z + reach <= 0.02) return;
    let l = 0,
      r = W,
      top = 0,
      bottom = H;
    if (z > reach) {
      const dx = (reach * (cam.zoom + abs(x - W * 0.5))) / (z - reach) + 1,
        dy = (reach * (cam.zoom + abs(y - H * 0.5))) / (z - reach) + 1;
      l = max(0, x - dx);
      r = min(W, x + dx);
      top = max(0, y - dy);
      bottom = min(H, y + dy);
      if (l > r || top > bottom) return;
    }
    gl.uniform4f(planet.at("box"), (l + r) / W - 1, 1 - (top + bottom) / H, (r - l) / W, (bottom - top) / H);
    int("kind", p.i);
    int("pass", pass);
    fl("radius", p.r);
    fl("pulse", p.energy);
    v3("center", p.pos);
    v3("axis", spinAxis[p.i + 1]);
    rgb("tint", p.i < 0 ? fire : palette[p.i]);
    fl("spin", p.i < 0 ? 0.006 * sceneTime : 0.009 * sceneTime * (1 + 0.19 * (p.i % 3)) + p.i * 0.147);
    gl.bindTexture(gl.TEXTURE_2D, textures[p.i]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function render(t) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    setup(planet, t);
    gl.bindTexture(gl.TEXTURE_2D, textures[-2]);
    int("pass", 0);
    gl.uniform4f(planet.at("box"), 0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
    for (const p of objects) body(p, 2, t);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const p of objects) body(p, 1, t);
    setup(flecks, t);
    gl.bindVertexArray(vao);
    int("kind", 0);
    rgb("tint", mix(blue, light, 0.5));
    gl.drawArrays(gl.POINTS, 0, 4600);
    int("kind", 1);
    rgb("tint", mix(gold, magenta, 0.5));
    gl.drawArrays(gl.POINTS, 4600, 3420);
    int("kind", 2);
    rgb("tint", mix(violet, light, 0.57));
    gl.drawArrays(gl.POINTS, 8020, 1100);
    gl.bindVertexArray(null);
    setup(line, t);
    for (const p of bodies) {
      int("kind", 0);
      fl("angle", p.angle);
      fl("radius", p.d);
      rgb("tint", palette[p.i]);
      fl("pulse", p.energy);
      const selected = hover === p.i || focusedWorld === p.i || drag?.p === p;
      fl("trackGain", clamp((len(sub(cam.eye, p.pos)) / p.r - 4.9) * 0.133, 0, 1));
      fl("widthPx", selected ? 5 : 3.45);
      fl("selected", selected ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 962);
      const age = t - p.pulse;
      if (age >= 0 && age < 1) {
        int("kind", 2);
        fl("radius", p.r * (1 + 2.3 * sqrt(age)));
        v3("center", p.origin || p.pos);
        fl("pulse", (1 - age) ** 2);
        fl("widthPx", 3.25);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 962);
      }
    }
    int("kind", 1);
    fl("pulse", sunBody.energy);
    fl("widthPx", 20);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 962);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    setup(planet, t);
    body(bodies[4], 3, t);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return { render, load, textures };
}
