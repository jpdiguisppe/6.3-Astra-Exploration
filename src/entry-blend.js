// Only the current orbit frame is retained. Camera changes immediately affect
// both sides of the transition, including when the pilot reverses direction.
let approachBuffer = null;

function disposeApproach() {
  const target = approachBuffer;
  approachBuffer = null;
  if (!target) return;
  if (target.copy) {
    target.copy.canvas.width = target.copy.canvas.height = 0;
  } else if (target.owner === renderer && !gl.isContextLost()) {
    gl.deleteTexture(target.frame);
    gl.deleteProgram(target.program);
  }
}

function approachTarget() {
  // A restored context has a new renderer, even if the context object survives.
  if (approachBuffer?.owner === renderer) return approachBuffer;
  if (!gl) {
    approachBuffer = { owner: renderer, copy: surface(canvas.width, canvas.height) };
  } else {
    const program = groundProgram(
      gl,
      `#version 300 es
      void main() {
        gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
      }`,
      `#version 300 es
      precision highp float;
      uniform highp sampler2D orbitFrame;
      uniform vec3 fog;
      uniform float orbitWeight, haze;
      out vec4 frag;
      void main() {
        vec3 orbit = texelFetch(orbitFrame, ivec2(gl_FragCoord.xy), 0).rgb;
        // Premultiplied source-over folds the thin haze into the same pass.
        float a = orbitWeight * (1.0 - haze);
        frag = vec4(orbit * a + fog * haze, a + haze);
      }`,
    );
    approachBuffer = {
      owner: renderer,
      frame: gl.createTexture(),
      width: 0,
      height: 0,
      program,
      orbitFrame: gl.getUniformLocation(program, "orbitFrame"),
      orbitWeight: gl.getUniformLocation(program, "orbitWeight"),
      haze: gl.getUniformLocation(program, "haze"),
      fog: gl.getUniformLocation(program, "fog"),
    };
  }
  return approachBuffer;
}

function renderApproach(g, view, t, fraction) {
  const f = clamp(fraction);
  const amount = f * f * (3 - 2 * f);
  const haze = 0.28 * amount * (1 - amount);
  if (!gl) {
    const c = canvas.getContext("2d");
    c.save();
    try {
      if (amount === 1) return drawGround(g, view);
      renderer.render(t);
      if (amount === 0) return;
      const { copy } = approachTarget();
      if (copy.canvas.width !== canvas.width) copy.canvas.width = canvas.width;
      if (copy.canvas.height !== canvas.height) copy.canvas.height = canvas.height;
      copy.globalCompositeOperation = "copy";
      copy.drawImage(canvas, 0, 0);
      drawGround(g, view);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = 1 - amount;
      c.drawImage(copy.canvas, 0, 0);
      c.globalAlpha = haze;
      c.fillStyle = color(gain(view.fog, 255));
      c.fillRect(0, 0, canvas.width, canvas.height);
    } finally {
      c.restore();
    }
    return;
  }

  const width = gl.drawingBufferWidth,
    height = gl.drawingBufferHeight;
  if (!width || !height) return;
  const active = gl.getParameter(gl.ACTIVE_TEXTURE);
  const program = gl.getParameter(gl.CURRENT_PROGRAM);
  const vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
  const viewport = gl.getParameter(gl.VIEWPORT);
  const depth = gl.isEnabled(gl.DEPTH_TEST),
    write = gl.getParameter(gl.DEPTH_WRITEMASK);
  const test = gl.getParameter(gl.DEPTH_FUNC),
    cull = gl.isEnabled(gl.CULL_FACE);
  const blend = gl.isEnabled(gl.BLEND);
  const srcRGB = gl.getParameter(gl.BLEND_SRC_RGB),
    dstRGB = gl.getParameter(gl.BLEND_DST_RGB);
  const srcAlpha = gl.getParameter(gl.BLEND_SRC_ALPHA),
    dstAlpha = gl.getParameter(gl.BLEND_DST_ALPHA);
  const rgbOp = gl.getParameter(gl.BLEND_EQUATION_RGB),
    alphaOp = gl.getParameter(gl.BLEND_EQUATION_ALPHA);
  gl.activeTexture(gl.TEXTURE0);
  const bound = gl.getParameter(gl.TEXTURE_BINDING_2D);
  try {
    gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
    if (amount === 1) return drawGround(g, view);
    gl.depthFunc(gl.LESS);
    gl.blendEquation(gl.FUNC_ADD);
    renderer.render(t);
    if (amount === 0) return;

    const target = approachTarget();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.frame);
    if (width !== target.width || height !== target.height) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGB, 0, 0, width, height, 0);
      target.width = width;
      target.height = height;
    } else {
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, width, height);
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    drawGround(g, view);

    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target.frame);
    gl.bindVertexArray(null);
    gl.useProgram(target.program);
    gl.uniform1i(target.orbitFrame, 0);
    gl.uniform1f(target.orbitWeight, 1 - amount);
    gl.uniform1f(target.haze, haze);
    gl.uniform3fv(target.fog, view.fog);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } finally {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bound);
    gl.activeTexture(active);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.viewport(...viewport);
    gl.blendEquationSeparate(rgbOp, alphaOp);
    gl.blendFuncSeparate(srcRGB, dstRGB, srcAlpha, dstAlpha);
    gl.depthMask(write);
    gl.depthFunc(test);
    if (depth) gl.enable(gl.DEPTH_TEST);
    else gl.disable(gl.DEPTH_TEST);
    if (blend) gl.enable(gl.BLEND);
    else gl.disable(gl.BLEND);
    if (cull) gl.enable(gl.CULL_FACE);
    else gl.disable(gl.CULL_FACE);
  }
}
