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
uniform sampler2D detailMap;
uniform int pass;
uniform mat3 textureFrame;
vec2 mapping(vec3 n){return vec2(.5+atan(n.x,-n.z)/TAU,.5-asin(clamp(n.y,-1.,1.))/PI);}
vec3 sampleSphere(vec2 uv){
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  return textureGrad(tex,uv,dx,dy).rgb;
}
// Low-pass the narrowest ringlets when a pixel spans many ridges.
float band(float x,float px){
  float profile=smoothstep(1.18,1.29,x)*(1.-smoothstep(2.052,2.085,x));
  profile*=.26+.74*smoothstep(1.36,1.415,x);
  profile*=1.-.98*smoothstep(1.714,1.74,x)*(1.-smoothstep(1.804,1.824,x));
  profile*=1.-.84*smoothstep(1.926,1.943,x)*(1.-smoothstep(1.95,1.96,x));
  float fine=1.-smoothstep(.0014,.008,px),mid=1.-smoothstep(.007,.04,px);
  float veins=.72+fine*(.09*sin(428.*x)+.07*sin(991.*x))+
    mid*(.088*sin(221.*x)+.081*sin(96.*x))+.09*sin(44.*x)+.04*cos(64.*x);
  return clamp(profile*veins,0.,1.);
}
void main(){
  vec3 v=normalize(ray);
  if(pass==0){
    vec2 uv=mapping(v);
    uv.x+=.65;
    // Tileable noise below a sky texel adds fine extinction and granularity.
    vec2 tile=uv*vec2(13.,7.);
    vec3 cloud=texture(detailMap,tile).rgb-.5;
    vec3 field=sampleSphere(uv+cloud.rg*.00072);
    field*=1.+cloud.r*.14+cloud.b*.18;
    float falloff=dot(v,view[2]);
    frag=vec4(field*(.54+.43*falloff),1.);
    return;
  }
  vec3 s=center-eye;
  float d=dot(s,v);
  vec3 across=s-d*v;
  float q=length(across)/radius;
  float aa=max(.00001,.66*fwidth(q));
  if(pass==1){
    // Coverage complements the disk. Put the corona just in front of the
    // limb so its transparent, antialiased fringe cannot cut a dark keyline.
    float glowAlpha=smoothstep(1.-aa,1.+aa,q);
    if(d<=0.||glowAlpha<=0.)discard;
    float fringe=d-radius*(sqrt(max(0.,1.-q*q))+.01);
    gl_FragDepth=1.0001-.02/max(.02,fringe*dot(view[2],v));
    float h=max(0.,q-1.);
    if(kind<0){
      float a=atan(dot(across,view[1]),dot(across,view[0]));
      vec2 uv=vec2(a/TAU+time*.002,.47+h*.11);
      float flare=texture(tex,uv).g;
      float flame=texture(tex,uv+vec2(.234,h*.12+flare*.014)).g;
      float rays=pow(abs(sin(51.*a+3.5*flame)*cos(83.*a+.13*time)),2.);
      float shaft=.21*exp(-.62*h)*pow(abs(cos(a)),760.);
      float height=max(0.,h+.107*(.8-flame)+.19*(.8-flare));
      vec3 halo=warm*(.83*exp(-11.*height)+(.21+.28*rays)*exp(-3.1*h)+shaft);
      halo+=amber*((.56+.17*pulse)*exp(-1.42*h)+.144*exp(-.49*h));
      frag=vec4(halo*glowAlpha*smoothstep(0.,radius*.6,d),1.);
    }else{
      vec3 limb=normalize(-across);
      float sun=dot(normalize(-center),limb);
      float lit=smoothstep(-.32,.75,sun);
      vec3 air=mix(tint,vec3(.14,.44,.92),.32);
      vec3 glow=mix(air,mix(tint,bright,.31),lit);
      float blue=pow(max(0.,dot(limb,normalize(vec3(-.58,.54,-.64)))),2.);
      vec3 halo=glow*((.06+.41*lit)*exp(-46.*h)+(.035+.083*lit)*exp(-5.*h)+(.018+.026*lit)*exp(-1.8*h));
      halo+=vec3(.16,.38,.65)*blue*.21*exp(-26.*h);
      halo+=tint*pulse*.45*exp(-1.3*h);
      float dawn=pow(max(0.,sun),13.);
      halo+=warm*dawn*(.26*exp(-8.5*h)+.09*exp(-2.6*h));
      halo+=vec3(.12,.46,.93)*blue*.22*exp(-7.*h);
      frag=vec4(halo*glowAlpha,1.);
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
    float px=fwidth(b);
    float opacity=band(b,px);
    float depth=t*dot(v,view[2]);
    gl_FragDepth=1.0001-.02/depth;
    float shadow=mix(1.,smoothstep(.84,1.13,length(cross(a,L))),step(dot(a,L),0.));
    float strata=.54+.28*sin(12.*b)+.15*cos(29.*b);
    vec3 rock=mix(vec3(.67,.38,.25),vec3(1.,.956,.82),strata);
    vec3 dust=mix(mix(vec3(.054,.118,.223),vec3(.188,.282,.396),strata),rock,shadow);
    float sparkle=(texture(tex,vec2(atan(a.x,a.z)/TAU,b*.18)).r-.7)*.26;
    frag=vec4(dust*(.93+opacity*.21+sparkle),opacity*.98);
    return;
  }
  float cover=1.-smoothstep(1.-aa,1.+aa,q);
  if(cover<=0.||d<=0.)discard;
  float front=sqrt(max(0.,1.-q*q));
  float hit=d-radius*front;
  if(hit<=.02)discard;
  gl_FragDepth=1.0001-.02/(hit*dot(v,view[2]));
  vec3 n=normalize(-across/radius-front*v);
  vec3 local=n*textureFrame;
  vec2 uv=mapping(local);
  vec3 raw=sampleSphere(uv);
  if(kind<0){
    float plasma=texture(detailMap,uv*vec2(7.,5.)+time*.008).r;
    vec3 heat=raw*vec3(1.32,1.,.89)+warm*(.058+.15*pulse)+ (plasma-.5)*.079;
    heat+=warm*.12*(1.-smoothstep(.45,1.,front));
    heat=mix(heat,bright,.73*pow(1.-front,3.5));
    frag=vec4(heat,cover);
    return;
  }
  // Central differences in the tangent plane smooth relief at the
  // terminator. Match the texture footprint, including across longitude 0.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec2 px=max(abs(dx)+abs(dy),1./vec2(textureSize(tex,0)));
  vec3 diffX=textureGrad(tex,uv+vec2(px.x,0.),dx,dy).rgb-textureGrad(tex,uv-vec2(px.x,0.),dx,dy).rgb;
  vec3 diffY=textureGrad(tex,uv+vec2(0.,px.y),dx,dy).rgb-textureGrad(tex,uv-vec2(0.,px.y),dx,dy).rgb;
  vec3 luminance=vec3(.26,.56,.18);
  vec3 T=normalize(textureFrame*vec3(-local.z,0.,local.x));
  vec3 slope=dot(diffX,luminance)*T/(TAU*px.x)+dot(diffY,luminance)*cross(T,n)/(PI*px.y);
  float power=kind==3?.006:kind==2?.005:kind==1?.004:kind==0?.003:.0018;
  vec3 N=normalize(n-power*slope*smoothstep(.02,.17,front));
  float sun=dot(n,L);
  float topography=clamp(dot(N-n,L),-.32,.32);
  float dayLight=clamp(sun+.033+topography,0.,1.);
  float lambert=sqrt(dayLight)*smoothstep(-.091,.15,sun);
  float rings=1.;
  if(kind==4&&abs(dot(axis,L))>.001){
    float t=-dot(n,axis)/dot(L,axis);
    float b=length(n+L*t);
    float px=fwidth(b);
    if(t>0.)rings=1.-.91*band(b,px);
  }
  vec3 reflected=normalize(vec3(-.58,.54,-.64));
  float nightLight=pow(max(0.,dot(n,reflected)),2.);
  vec3 ambient=mix(vec3(.035,.062,.139),vec3(.084,.251,.46),nightLight);
  vec3 shade=raw*ambient+vec3(.009,.018,.042);
  float dusk=1.-smoothstep(0.,.36,sun);
  vec3 day=raw*(.083+.99*lambert*rings)*mix(vec3(1.,.99,.94),vec3(1.,.53,.23),dusk*.58);
  vec3 light=mix(shade,day,smoothstep(-.13,.11,sun));
  float fresnel=pow(1.-front,3.);
  vec3 rim=mix(vec3(.16,.44,.9),mix(tint,bright,.47),smoothstep(-.36,.5,sun));
  float corona=.16+nightLight*.56+.91*smoothstep(-.32,.46,sun);
  light+=rim*corona*(.26*(1.-front)+.92*fresnel);
  light+=vec3(.95,.42,.1)*.16*exp(-abs(sun)*9.);
  // A thin line of forward-scattered silver over the warm terminator.
  float silver=pow(1.-front,9.);
  light+=vec3(.43,.7,.89)*silver*(.32+nightLight*.4);
  if(kind==4)light+=vec3(1.,.57,.18)*(.18*pow(1.-front,1.3))*smoothstep(-.09,.22,sun);
  float sheen=max(0.,dot(mix(N,n,.58),normalize(L-v)));
  float water=kind==0?1.-smoothstep(.18,.46,raw.r):0.;
  light+=warm*(.06*pow(sheen,25.)+.72*water*pow(sheen,49.))*rings;
  if(kind==2)light+=vec3(1.,.36,.095)*smoothstep(.43,.85,raw.g)*(.86+.12*sin(time*1.8));
  if(kind==5)light+=vec3(.13,.5,.58)*smoothstep(.63,.9,raw.g)*.34*dusk;
  if(kind==1||kind==3){
    // A luminous polar oval changes phase independently of the crust.
    vec2 uvAurora=vec2(uv.x*3.+time*.013,uv.y*.8+time*.006);
    vec2 swirl=texture(detailMap,uvAurora).rg-.5;
    float edge=abs(local.y)-(.78+.043*sin(uv.x*TAU*4.+time*.15))+swirl.x*.062;
    float streamers=exp(-abs(edge)*23.)*(.48+swirl.y);
    vec3 curtain=kind==1?vec3(.03,.96,.71):vec3(.82,.12,1.);
    light+=curtain*streamers*(1.-smoothstep(-.5,.37,sun))*.69;
  }
  light+=pulse*(.15*bright+.33*tint*fresnel);
  frag=vec4(light,cover);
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
    float k=.26+.12*trail+.08*selected;
    float solid=1.-smoothstep(k-.145,k+.155,x);
    float alpha=solid*(.195+trail*.54+selected*.39+.17*pulse);
    alpha+=.117*(1.-x)*trail;
    frag=vec4(mix(tint,bright,.54-.35*trail)*alpha*trackGain,1.);
  }else if(kind==1){
    float amp=(.72*exp(-x*31.)+.18*exp(-x*6.)+.035*(1.-x))*(1.-smoothstep(.89,1.,progress));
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
out float diameter;
void main(){
  vec3 world=point;
  if(kind==0)world=110.*point+eye;
  if(kind==1){
    float a=time*.032*pow(12.6/length(world),1.5);
    world.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*world.xz;
  }
  vec4 p=proj(world);gl_Position=p;
  float size=data.x;
  if(kind!=0)size=clamp(data.x*focal/max(.001,p.w),.35,kind==1?3.5:2.);
  gl_PointSize=scale*(size+1.);
  diameter=size;
  if(kind==0)gl_PointSize=scale*(size<1.45?size+1.1:size*(size>3.5?12.:7.5));
  tone=data.y;
  alpha=kind==0?.77+.16*sin(653.*data.y+time*.51):min(.9,size*.46);
  if(kind==1)alpha*=.62;
  if(kind==2)alpha*=.48;
}`,
    ns`
in float alpha;
in float tone;
in float diameter;
out vec4 frag;
void main(){
  vec2 d=abs(gl_PointCoord-.5)*2.;
  float dist=length(d);
  float a=1.-smoothstep(.06,1.,dist);
  if(kind==0){
    vec3 col=mix(vec3(.42,.68,1.),vec3(.96,1.,1.),smoothstep(0.,.72,tone));
    col=mix(col,vec3(1.,.74,.51),smoothstep(.72,.93,tone));
    if(diameter>1.45){
      float spikes=pow(max(0.,1.-min(d.x,d.y)),38.)*pow(max(0.,1.-dist),2.);
      float halo=exp(-4.6*dist);
      float star=1.-smoothstep(.045,.145,dist);
      float brilliance=smoothstep(1.45,2.85,diameter);
      a=star*1.28+halo*(.24+brilliance*.46)+spikes*brilliance*.62;
      if(diameter>3.5){
        float streak=pow(max(0.,1.-min(d.x,d.y)),35.)*pow(max(0.,1.-dist),2.);
        a=exp(-dist*dist*300.)*2.1+halo*.82+streak*1.19;
        col=mix(col,vec3(1.),.44*halo);
      }
    }
    frag=vec4(col*a*alpha*min(1.,diameter),1.);
  }else frag=vec4(mix(tint,bright,tone)*a*alpha,1.);
}`,
  );
  const rocks = program(
    ns`
layout(location=0) in vec3 corner;
out vec3 position;
out vec3 baseColor;
float hash(float seed){return fract(sin(seed*1.3456)*2543.123);}
mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  float id=float(gl_InstanceID)+1.;
  float r=12.65+.87*(hash(id)-.50);
  float theta=TAU*hash(3.*id+7.)+time*.032*pow(12.6/r,1.5);
  vec3 center=vec3(cos(theta)*r,.52*(hash(7.*id)-.5),sin(theta)*r);
  float size=.017+.058*pow(hash(id*31.),2.);
  vec3 offset=corner*(.68+.54*hash(dot(corner,vec3(19.,31.,59.))+id));
  offset.y*=.48+.52*hash(101.+id);
  offset.xz=rotate(id+time*.68)*offset.xz;
  offset.xy=rotate(.76*id+time*(hash(id)-.5))*offset.xy;
  position=center+offset*size;
  baseColor=mix(vec3(.76,.46,.28),vec3(.68,.76,.94),hash(id*7.4));
  gl_Position=proj(position);
}`,
    ns`
in vec3 position;
in vec3 baseColor;
out vec4 frag;
void main(){
  vec3 n=normalize(cross(dFdx(position),dFdy(position)));
  float key=max(0.,dot(n,-normalize(position)));
  float rim=1.-abs(dot(n,normalize(eye-position)));
  vec3 col=baseColor*(.09+.94*key)+vec3(.066,.126,.205)*(.29+rim);
  frag=vec4(col,smoothstep(.13,.58,distance(position,eye)));
}`,
  );
  const belt = gl.createVertexArray();
  {
    const a = 0.526,
      b = 0.851;
    const vertices = [
      [-a, b, 0],
      [a, b, 0],
      [-a, -b, 0],
      [a, -b, 0],
      [0, -a, b],
      [0, a, b],
      [0, -a, -b],
      [0, a, -b],
      [b, 0, -a],
      [b, 0, a],
      [-b, 0, -a],
      [-b, 0, a],
    ];
    const indices = [
      0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9,
      4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
    ];
    gl.bindVertexArray(belt);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices.flat()), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(indices), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }
  const rng = seeded(4510),
    points = Array.from(starCatalogue()),
    starCount = points.length / 5;
  for (let i = 0; i < 3420; i++) {
    const a = rng() * TAU,
      r = 12.71 + (rng() + rng() + rng() - 1.5) * 0.64;
    points.push(r * cos(a), (rng() + rng() - 1) * 0.25, r * sin(a), 0.01 + pow(rng(), 5) * 0.066, rng());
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
  // Periodic noise, precomputed once for sub-texel filaments and surface grit.
  const detail = gl.createTexture();
  {
    const data = new Uint8Array(256 * 256 * 4);
    for (let y = 0, j = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const layer = (scale, offset) => {
          const u = x / scale,
            v = y / scale;
          const lo = floor(v) * scale + offset,
            hi = ((lo - offset + scale) % 256) + offset;
          const a = floor(u) * scale,
            b = (a + scale) % 256;
          const p = u - floor(u),
            q = v - floor(v);
          const sample = (col, row) => grid[(row * 256 + col) & 65535];
          return (
            (sample(a, lo) * (1 - p) + sample(b, lo) * p) * (1 - q) +
            (sample(a, hi) * (1 - p) + sample(b, hi) * p) * q
          );
        };
        data[j++] = 255 * (layer(8, 0) * 0.35 + layer(4, 2) * 0.38 + layer(2, 1) * 0.27);
        data[j++] = 255 * (layer(8, 5) * 0.35 + layer(4, 7) * 0.38 + layer(2, 3) * 0.27);
        data[j++] = 255 * grid[x + y * 256];
        data[j++] = 255;
      }
    gl.bindTexture(gl.TEXTURE_2D, detail);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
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
    const frame = planetFrame(p.i, p.i < 0 ? sceneTime : planetTime(p.i));
    v3("axis", frame.axis);
    rgb("tint", p.i < 0 ? fire : palette[p.i]);
    if (pass === 2) {
      gl.uniformMatrix3fv(planet.at("textureFrame"), false, [
        ...frame.textureX,
        ...frame.axis,
        ...frame.textureZ,
      ]);
    }
    gl.bindTexture(gl.TEXTURE_2D, textures[p.i]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function render(t, portrait = null) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    setup(planet, t);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, detail);
    int("detailMap", 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[-2]);
    int("pass", 0);
    gl.uniform4f(planet.at("box"), 0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (portrait) body(portrait, 2, t);
    else for (const p of objects) body(p, 2, t);
    if (!portrait) {
      setup(rocks, t);
      gl.bindVertexArray(belt);
      gl.drawElementsInstanced(gl.TRIANGLES, 60, gl.UNSIGNED_BYTE, 0, 410);
      gl.bindVertexArray(null);
      setup(planet, t);
    }
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE);
    if (portrait) body(portrait, 1, t);
    else for (const p of objects) body(p, 1, t);
    setup(flecks, t);
    gl.bindVertexArray(vao);
    int("kind", 0);
    rgb("tint", mix(blue, light, 0.5));
    gl.drawArrays(gl.POINTS, 0, starCount);
    if (!portrait) {
      int("kind", 1);
      rgb("tint", mix(gold, magenta, 0.5));
      gl.drawArrays(gl.POINTS, starCount, 3420);
      int("kind", 2);
      rgb("tint", mix(violet, light, 0.57));
      gl.drawArrays(gl.POINTS, starCount + 3420, 1100);
    }
    gl.bindVertexArray(null);
    if (!portrait) {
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
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    setup(planet, t);
    if (!portrait || portrait.i === 4) body(bodies[4], 3, t);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
  return { render, load, textures };
}
