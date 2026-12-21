// Surface observer. Sky colors are in the same display space as the terrain.
function createHorizon(i) {
  const fog = [
    [0.77, 0.87, 0.77],
    [0.72, 0.82, 0.95],
    [0.93, 0.43, 0.27],
    [0.84, 0.49, 0.84],
    [0.96, 0.68, 0.43],
    [0.5, 0.84, 0.92],
  ][i];
  const middle = [
    [0.058, 0.318, 0.397],
    [0.135, 0.286, 0.54],
    [0.425, 0.125, 0.14],
    [0.16, 0.052, 0.35],
    [0.49, 0.255, 0.2],
    [0.057, 0.365, 0.565],
  ][i];
  const solar = [
    [1, 0.805, 0.55],
    [0.89, 0.939, 1],
    [1, 0.533, 0.224],
    [1, 0.62, 0.67],
    [1, 0.775, 0.45],
    [1, 0.83, 0.62],
  ][i];
  const unit = (v) => {
    const m = Math.hypot(...v);
    return v.map((x) => x / m);
  };
  const sun = unit(
    [
      [-0.41, 0.271, -1],
      [0.42, 0.336, -1],
      [-0.38, 0.255, -1],
      [0.34, 0.248, -1],
      [0.38, 0.284, -1],
      [-0.44, 0.324, -1],
    ][i],
  );
  const moon = unit(
    [
      [0.436, 0.316, -1],
      [-0.32, 0.298, -1],
      [0.39, 0.298, -1],
      [-0.44, 0.31, -1],
      [-0.34, 0.33, -1],
      [0.33, 0.337, -1],
    ][i],
  );
  const radius = [0.161, 0.115, 0.137, 0.175, 0.116, 0.127][i];
  const axis = unit(
    [
      [0.36, 0.84, -0.11],
      [0.1, 0.97, 0.1],
      [0.27, 0.93, 0.13],
      [-0.29, 0.93, 0.18],
      [-0.32, 0.94, -0.08],
      [0.12, 0.95, 0.16],
    ][i],
  );

  const vertex = `#version 300 es
precision highp float;
uniform vec3 forwardAxis, xAxis, yAxis;
out vec3 worldRay;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  gl_Position=vec4(p,0.,1.);
  worldRay=forwardAxis+p.x*xAxis+p.y*yAxis;
}`;
  const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D stars, moonMap;
uniform vec3 fog,sky,solar,sun,moon,pole;
uniform float time,radius,horizonDrop;
uniform int world;
in vec3 worldRay;
out vec4 frag;
const float PI=3.141592654;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float vapourNoise(vec2 p){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float cirrus(vec2 v){
  mat2 m=mat2(1.73,1.13,-1.13,1.73);
  float n=.54*vapourNoise(v);
  v=m*v+8.1;n+=.26*vapourNoise(v);
  v=m*v+1.2;n+=.13*vapourNoise(v);
  v=m*v+32.;n+=.07*vapourNoise(v);
  return n;
}
vec3 sphere(sampler2D tex,vec3 d,float phase){
  vec2 uv=vec2(.5+atan(d.x,-d.z)/(2.*PI)+phase,.5-asin(clamp(d.y,-1.,1.))/PI);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  return textureGrad(tex,uv,dx,dy).rgb;
}
// The same translucent bands can be seen on a remote globe or from below.
float annulus(float d){
  float w=min(.032,fwidth(d)*.8+.00045);
  float bands=smoothstep(1.24-w,1.41+w,d)*(1.-smoothstep(2.02-w,2.087+w,d));
  bands*=.36+.64*smoothstep(1.41-w,1.43+w,d);
  bands*=1.-.97*(1.-smoothstep(.028-w,.03+w,abs(d-1.765)));
  bands*=1.-.69*(1.-smoothstep(.005-w,.006+w,abs(d-1.939)));
  float grooves=.084*sin(290.*d)+.07*cos(552.*d)+.037*sin(1792.*d);
  return bands*(.72+.11*sin(47.*d)+.05*cos(102.*d)+grooves*(1.-smoothstep(.002,.016,w)));
}
vec3 giant(vec3 base,vec3 rd,vec3 air){
  float k=dot(rd,moon);
  vec3 q=(rd*k-moon)/radius;
  float d=length(q),a=min(.06,max(.001,.68*fwidth(d)));
  float front=sqrt(max(.0,1.-d*d));
  vec3 n=normalize(q-rd*front);
  vec3 e=normalize(cross(pole,vec3(0,0,1)));
  vec3 local=vec3(dot(n,e),dot(n,pole),dot(n,cross(e,pole)));
  vec3 albedo=sphere(moonMap,local,.21+time*.00087);
  vec3 L=normalize(sun-.62*moon);
  float cosine=dot(n,L);
  float phase=sqrt(max(0.,cosine+.028));
  float rim=pow(1.-front,3.);
  vec3 glow=mix(solar,vec3(1.),.62);
  vec3 disk=albedo*(.105+phase*1.12)*mix(solar,vec3(1.),.68);
  disk+=air*.26+rim*glow*(.11+.6*smoothstep(-.31,.68,cosine));
  float haze=.14+.74*(1.-smoothstep(.04,.31,rd.y));
  disk=mix(disk,air,haze);
  float mask=1.-smoothstep(1.-a,1.+a,d);
  float limblight=exp(-max(0.,d-1.)*25.)*(.044+.147*phase);
  vec3 result=mix(base+glow*limblight,disk,mask);
  if(world==2){
    float denominator=dot(rd,pole);
    float t=dot(moon,pole)/(abs(denominator)<.0001?.0001:denominator);
    vec3 fragmentPosition=(t*rd-moon)/radius;
    float dist=length(fragmentPosition);
    float opacity=annulus(dist);
    float shadow=smoothstep(.96,1.02,length(cross(fragmentPosition,L)));
    if(dot(fragmentPosition,L)>0.)shadow=1.;
    if(t>0.&&(d>=1.||t<k-radius*front)){
      vec3 stone=mix(vec3(.8,.49,.31),vec3(1.,.94,.72),.42+.23*cos(22.*dist));
      result=mix(result,mix(stone*(.35+.65*shadow),air,haze),opacity);
    }
  }
  return k>0.?result:base;
}
vec3 ringSky(vec3 col,vec3 rd){
  // Intersect the equatorial plane from a mid-latitude dune field.
  vec3 normal=normalize(vec3(.46,-.54,-.705));
  float v=dot(normal,rd);
  float t=-normal.y/max(.01,v);
  float d=length(vec3(0,1,0)+rd*t);
  float a=annulus(d);
  vec3 rock=mix(vec3(.91,.58,.34),vec3(1.,.965,.83),.6+.22*sin(24.*d));
  float light=.56+.3*sat(dot(rd,sun));
  return mix(col,rock*light+fog*.185,a*.94*smoothstep(.04,.23,rd.y));
}
void main(){
  vec3 rd=normalize(worldRay);
  // Let the sky dome extend to the curved horizon during climbs.
  rd=normalize(rd+vec3(0.,horizonDrop,0.));
  float y=max(rd.y,0.);
  float h=1.-exp(-6.3*y);
  float seed=float(world);
  vec3 deep=sky*.09+vec3(.004,.007,.021);
  vec3 air=mix(fog,mix(sky,deep,smoothstep(.025,.56,y)),h);
  vec3 field=sphere(stars,rd,.074*seed+.214);
  vec3 col=air+field*smoothstep(.055,.51,y)*.51;
  if(world==1||world==3){
    vec2 u=rd.xz/(.34+y)*2.1;
    float warp=vapourNoise(2.*u+.02*time);
    float braid=abs(u.y+2.42+.53*warp+.38*sin(2.6*u.x+time*.04));
    float beams=.4+.6*vapourNoise(vec2(51.*u.x+12.*warp,.023*time));
    vec3 light=world==1?vec3(.05,.94,.68):vec3(.52,.21,1.);
    col+=mix(light,vec3(.68,.21,.94),sat(braid))*beams*.38*exp(-2.8*braid);
  }
  col=giant(col,rd,air);
  if(world==4)col=ringSky(col,rd);
  // Drifting high-altitude dust and cold cirrus projected onto a curved sky shell.
  vec2 uv=rd.xz*(sqrt(y*y+.081)-y)*16.;
  uv=mat2(1.,.35,-.5,1.41)*uv+7.787*seed+vec2(.009,-.002)*time;
  float swirl=vapourNoise(uv*1.6)-.5;
  float wisps=cirrus(vec2(uv.x*1.9,uv.y*4.3)+swirl*.89);
  float cover=smoothstep(.46,.797,wisps+.18*swirl)*h*(1.-smoothstep(.25,.82,y));
  float chord=length(rd-sun);
  float dusk=exp(-3.5*chord);
  vec3 tint=mix(fog,solar,dusk);
  vec3 vapor=mix(col*.85,tint,.32+.47*dusk);
  vapor+=solar*.19*exp(-26.*abs(wisps-.588));
  col=mix(col,vapor,cover*.48);
  // Forward scattering, bright inner aureole and a small stellar disk.
  float size=world==2?.042:world==4?.036:.029;
  float edge=max(0.,chord-size);
  col+=h*solar*(.21*exp(-2.35*edge)+.51*exp(-8.1*edge)+.51*exp(-49.*edge))*(1.-.25*cover);
  float halo=exp(-abs(rd.y-sun.y)*173.-chord*5.);
  col+=solar*.174*halo;
  float w=fwidth(chord);
  col=mix(col,vec3(1.,.985,.928),1.-smoothstep(size-w,size+w,chord));
  col+=vec3((hash(gl_FragCoord.xy)-.5)/255.);
  frag=vec4(col,1.);
}`;
  let program = null,
    vao = null;
  const location = {};
  function draw(gl, view) {
    if (!program) {
      program = groundProgram(gl, vertex, fragment);
      vao = gl.createVertexArray();
      for (const name of [
        "sun",
        "solar",
        "moon",
        "fog",
        "sky",
        "pole",
        "xAxis",
        "yAxis",
        "forwardAxis",
        "stars",
        "moonMap",
        "world",
        "time",
        "radius",
        "horizonDrop",
      ]) {
        location[name] = gl.getUniformLocation(program, name);
      }
    }
    const oldProgram = gl.getParameter(gl.CURRENT_PROGRAM),
      oldVAO = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const depth = gl.isEnabled(gl.DEPTH_TEST),
      blend = gl.isEnabled(gl.BLEND);
    const write = gl.getParameter(gl.DEPTH_WRITEMASK),
      active = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const tex0 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, view.skyTexture);
    gl.activeTexture(gl.TEXTURE1);
    const tex1 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D, view.planetTexture);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    gl.uniform1i(location.stars, 0);
    gl.uniform1i(location.moonMap, 1);
    gl.uniform1i(location.world, i);
    gl.uniform1f(location.time, view.time);
    gl.uniform1f(location.radius, radius);
    gl.uniform1f(location.horizonDrop, view.horizonDrop);
    gl.uniform3fv(location.fog, fog);
    gl.uniform3fv(location.sky, middle);
    gl.uniform3fv(location.sun, sun);
    gl.uniform3fv(location.solar, solar);
    gl.uniform3fv(location.moon, moon);
    gl.uniform3fv(location.pole, axis);
    gl.uniform3fv(location.forwardAxis, view.fwd);
    gl.uniform3fv(
      location.xAxis,
      view.right.map((x) => x * view.tan * view.aspect),
    );
    gl.uniform3fv(
      location.yAxis,
      view.up.map((x) => x * view.tan),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, tex1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex0);
    gl.activeTexture(active);
    if (depth) gl.enable(gl.DEPTH_TEST);
    if (blend) gl.enable(gl.BLEND);
    gl.depthMask(write);
    gl.bindVertexArray(oldVAO);
    gl.useProgram(oldProgram);
  }
  function dispose(gl) {
    if (program) gl.deleteProgram(program);
    if (vao) gl.deleteVertexArray(vao);
    program = vao = null;
  }
  return { sun, fog, draw, dispose };
}
