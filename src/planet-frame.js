// The tilted pole and zero-phase texture basis are fixed in orbital space.
// Index -1 is the sun. Longitude grows from -textureZ towards +textureX.
const planetBases = [
  [0.1, 0.97, 0.1],
  [-0.29, 0.93, 0.18],
  [0.12, 0.95, 0.16],
  [-0.32, 0.94, -0.08],
  [0.22, 0.96, 0.03],
  [0.36, 0.84, -0.11],
  [0.16, 0.96, 0.32],
].map((tilt) => {
  const axis = unit(tilt);
  const x = unit([axis[1], -axis[0], 0]);
  const z = [x[1] * axis[2], -x[0] * axis[2], x[0] * axis[1] - x[1] * axis[0]];
  return { axis, x, z };
});

// Convert directions or planet-centred offsets. These rotations preserve
// length and handedness. Position translation and scale belong to the caller.
function planetFrame(i, time) {
  const { axis, x, z } = planetBases[i + 1];
  const turns = i < 0 ? 0.006 * time : 0.009 * time * (1 + 0.19 * (i % 3)) + i * 0.147;
  const angle = TAU * (turns - floor(turns));
  const c = cos(angle),
    s = sin(angle);
  // Applying the longitudinal phase before the spherical UV lookup makes
  // picking and both renderers use exactly the same rotating meridian.
  const textureX = x.map((v, j) => c * v - s * z[j]);
  const textureZ = z.map((v, j) => c * v + s * x[j]);
  // In terrain coordinates the prime equator is +Y and north is -Z.
  // Increasing texture longitude at that point points along -X.
  const toLocal = (v) => [-dot(v, textureX), -dot(v, textureZ), -dot(v, axis)];
  const toSpace = (v) => textureX.map((xj, j) => -v[0] * xj - v[1] * textureZ[j] - v[2] * axis[j]);
  return { toLocal, toSpace, textureX, axis, textureZ };
}
