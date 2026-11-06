/**
 * Haberdasher geometry for the demo and its node tests.
 *
 * The coordinates are Dudeney's 1907 construction (The Canterbury Puzzles,
 * puzzle 26). The exact proof lives in the threedee project
 * `projects/haberdasher/geometry.py`, which writes `pieces.json`. This
 * module rebuilds the same points in floating point and swings the hinge
 * chain, so a test can reject a JSON file that has drifted from the
 * construction.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */

function hypot(x, y) {
  return Math.hypot(x, y);
}

function unit(dx, dy) {
  const len = hypot(dx, dy);
  return [dx / len, dy / len, len];
}

/** Circle/line hits as (t, point) on origin + t * direction. */
function circleLine(center, radius, origin, direction) {
  const [dx, dy] = direction;
  const ox = origin[0] - center[0];
  const oy = origin[1] - center[1];
  const qa = dx * dx + dy * dy;
  const qb = 2 * (ox * dx + oy * dy);
  const qc = ox * ox + oy * oy - radius * radius;
  const disc = qb * qb - 4 * qa * qc;
  const root = Math.sqrt(Math.max(0, disc));
  return [(-qb - root) / (2 * qa), (-qb + root) / (2 * qa)].map((t) => [
    t,
    [origin[0] + t * dx, origin[1] + t * dy],
  ]);
}

function foot(p, a, b) {
  const vx = b[0] - a[0];
  const vy = b[1] - a[1];
  const t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy);
  return [a[0] + t * vx, a[1] + t * vy];
}

/**
 * Dudeney's construction for an equilateral triangle of side 1.
 * Returns named points A..M.
 */
export function constructPoints() {
  const side = 1;
  const sq3 = Math.sqrt(3);
  const A = [0, 0];
  const B = [side, 0];
  const C = [side / 2, (side * sq3) / 2];
  const D = [side / 2, 0];
  const E = [(B[0] + C[0]) / 2, (B[1] + C[1]) / 2];
  const eb = hypot(B[0] - E[0], B[1] - E[1]);
  const [ux, uy] = unit(E[0] - A[0], E[1] - A[1]);
  const F = [E[0] + ux * eb, E[1] + uy * eb];
  const G = [(A[0] + F[0]) / 2, (A[1] + F[1]) / 2];
  const radius = hypot(G[0] - A[0], G[1] - A[1]);
  const hits = circleLine(G, radius, E, [B[0] - E[0], B[1] - E[1]]);
  const beyond = hits.filter(([t]) => t > 1 + 1e-9);
  if (beyond.length !== 1) throw new Error("expected one H beyond B");
  const H = beyond[0][1];
  const eh = hypot(H[0] - E[0], H[1] - E[1]);
  const acHits = circleLine(E, eh, A, [C[0] - A[0], C[1] - A[1]]);
  const onAc = acHits.filter(([t]) => t >= -1e-9 && t <= 1 + 1e-9);
  if (onAc.length !== 1) throw new Error("expected one J on AC");
  const J = onAc[0][1];
  const [kx, ky] = unit(C[0] - A[0], C[1] - A[1]);
  const K = [J[0] + kx * eb, J[1] + ky * eb];
  const L = foot(D, E, J);
  const M = foot(K, E, J);
  return { A, B, C, D, E, F, G, H, J, K, L, M };
}

export {
  chirality,
  overlapArea,
  polygonArea,
  pose,
  reflectRingY,
  translateRing,
} from "../../shared/dissection.js";
