/**
 * Pure geometry helpers used by the demo shell and content.
 * No DOM / Three.js — unit-testable from Node.
 */

/** @param {[number,number,number]} a @param {[number,number,number]} b */
export function crossProduct(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Cross product under a handedness convention.
 * RHS (mathematics / OpenGL / Three.js): standard right-hand rule.
 * LHS (DirectX / Unity world): opposite polarity, same magnitude.
 * @param {'rhs'|'lhs'} handedness
 */
export function orientedCrossProduct(a, b, handedness = "rhs") {
  const c = crossProduct(a, b);
  if (handedness === "lhs") return [-c[0], -c[1], -c[2]];
  return c;
}

/** @param {[number,number,number]} a @param {[number,number,number]} b */
export function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** @param {[number,number,number]} v */
export function length(v) {
  return Math.hypot(v[0], v[1], v[2]);
}

/** @param {[number,number,number]} v */
export function normalize(v) {
  const L = length(v);
  if (L < 1e-12) return [0, 0, 0];
  return [v[0] / L, v[1] / L, v[2] / L];
}

/** @param {[number,number,number]} a @param {[number,number,number]} b */
export function add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

/** @param {[number,number,number]} a @param {[number,number,number]} b */
export function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

/** @param {[number,number,number]} v @param {number} s */
export function scale(v, s) {
  return [v[0] * s, v[1] * s, v[2] * s];
}

/**
 * Plain-drag orbit: horizontal → yaw about world up; vertical → pitch.
 * @returns {{ yaw: number, pitch: number }}
 */
export function applyOrbitDelta(yaw, pitch, dx, dy, speed = 0.0075) {
  let nextPitch = pitch + dy * speed;
  const limit = Math.PI / 2 - 0.05;
  nextPitch = Math.max(-limit, Math.min(limit, nextPitch));
  return {
    yaw: yaw + dx * speed,
    pitch: nextPitch,
  };
}

/**
 * Camera position from spherical orbit about a target.
 * @param {[number,number,number]} target
 * @param {number} yaw
 * @param {number} pitch
 * @param {number} radius
 * @returns {[number,number,number]}
 */
export function orbitPosition(target, yaw, pitch, radius) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [
    target[0] + radius * cp * sy,
    target[1] + radius * sp,
    target[2] + radius * cp * cy,
  ];
}

/**
 * Shift-drag pan: move target in the camera's right/up plane.
 * @param {[number,number,number]} target
 * @param {[number,number,number]} right unit
 * @param {[number,number,number]} up unit
 * @param {number} dx pixels
 * @param {number} dy pixels
 * @param {number} speed world units per pixel
 * @returns {[number,number,number]}
 */
export function applyPanDelta(target, right, up, dx, dy, speed = 0.004) {
  // Screen-right drag moves target left in view (natural pan).
  return [
    target[0] - right[0] * dx * speed + up[0] * dy * speed,
    target[1] - right[1] * dx * speed + up[1] * dy * speed,
    target[2] - right[2] * dx * speed + up[2] * dy * speed,
  ];
}

/**
 * Camera basis from eye looking at target (Y-up).
 * @returns {{ forward: number[], right: number[], up: number[] }}
 */
export function cameraBasis(eye, target, worldUp = [0, 1, 0]) {
  const forward = normalize(sub(target, eye));
  let right = normalize(crossProduct(forward, worldUp));
  if (length(right) < 1e-8) {
    right = normalize(crossProduct(forward, [0, 0, 1]));
  }
  const up = normalize(crossProduct(right, forward));
  return { forward, right, up };
}

/**
 * Intersect a camera ray (through NDC) with the plane through `pointOnPlane`
 * whose normal is the camera forward (screen-parallel plane).
 *
 * Ray: eye + t * dir
 * Plane: n · (x - p) = 0 with n = forward (from eye toward target, or given).
 *
 * @param {[number,number,number]} eye
 * @param {[number,number,number]} rayDir unit direction into the scene
 * @param {[number,number,number]} planePoint
 * @param {[number,number,number]} planeNormal unit
 * @returns {[number,number,number]|null}
 */
export function rayPlaneIntersect(eye, rayDir, planePoint, planeNormal) {
  const denom = dot(planeNormal, rayDir);
  if (Math.abs(denom) < 1e-10) return null;
  const t = dot(planeNormal, sub(planePoint, eye)) / denom;
  if (t < 0) return null;
  return add(eye, scale(rayDir, t));
}

/**
 * Build a world-space ray direction from NDC coords and camera basis.
 * Approximate pinhole: dir = normalize(forward + ndcX * tanH * right + ndcY * tanV * up)
 * ndcY is positive up (caller flips from CSS if needed).
 *
 * @param {number} ndcX [-1,1]
 * @param {number} ndcY [-1,1]
 * @param {[number,number,number]} forward unit toward scene
 * @param {[number,number,number]} right unit
 * @param {[number,number,number]} up unit
 * @param {number} vFovRad vertical FOV
 * @param {number} aspect width/height
 */
export function rayDirFromNdc(ndcX, ndcY, forward, right, up, vFovRad, aspect) {
  const tanV = Math.tan(vFovRad / 2);
  const tanH = tanV * aspect;
  return normalize(
    add(
      add(forward, scale(right, ndcX * tanH)),
      scale(up, ndcY * tanV),
    ),
  );
}

/**
 * Drag a point in the plane parallel to the screen through that point.
 * @returns {[number,number,number]|null} new world position
 */
export function dragPointInScreenPlane(
  eye,
  target,
  point,
  ndcX,
  ndcY,
  vFovRad,
  aspect,
) {
  const { forward, right, up } = cameraBasis(eye, target);
  // Plane faces the camera: normal from point toward camera ≈ -forward when looking at target
  const planeNormal = normalize(sub(eye, point));
  const n = length(planeNormal) > 1e-8 ? planeNormal : scale(forward, -1);
  const rayDir = rayDirFromNdc(ndcX, ndcY, forward, right, up, vFovRad, aspect);
  return rayPlaneIntersect(eye, rayDir, point, n);
}

/**
 * Distance to fit a sphere of `radius` in both H and V FOV.
 */
export function framingDistance(frameRadius, vFovRad, aspect) {
  const hFov = 2 * Math.atan(Math.tan(vFovRad / 2) * Math.max(aspect, 1e-6));
  return frameRadius / Math.min(Math.sin(vFovRad / 2), Math.sin(hFov / 2));
}

/**
 * Triangle list for parallelogram 0 → a → a+b → b (two triangles).
 * @returns {Float32Array} length 18 (6 vertices × 3)
 */
export function parallelogramPositions(a, b) {
  const ab = add(a, b);
  return new Float32Array([
    0, 0, 0,
    a[0], a[1], a[2],
    ab[0], ab[1], ab[2],
    0, 0, 0,
    ab[0], ab[1], ab[2],
    b[0], b[1], b[2],
  ]);
}

/** Arrow shaft/head split; tip length always equals input length. */
export function arrowMetrics(len, headLenMax = 0.18, headFrac = 0.35) {
  const L = Math.max(len, 0);
  if (L < 1e-8) return { headLen: 0, shaftLen: 0, tip: 0 };
  const headLen = Math.min(headLenMax, L * headFrac);
  const shaftLen = Math.max(L - headLen, 1e-6);
  return { headLen, shaftLen, tip: shaftLen + headLen };
}
