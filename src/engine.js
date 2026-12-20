let gl,
  stalled = false,
  generation = 0;
function initRenderer() {
  try {
    gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: true,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    if (gl) renderer = createGPU(gl);
  } catch (e) {
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    gl = null;
  }
  if (!gl) renderer = createFallback(canvas);
}
initRenderer();
