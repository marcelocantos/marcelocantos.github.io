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

export function polygonArea(ring) {
  let acc = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    acc += p[0] * q[1] - q[0] * p[1];
  }
  return acc / 2;
}

function rot(pivot, phi, x) {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  const dx = x[0] - pivot[0];
  const dy = x[1] - pivot[1];
  return [pivot[0] + c * dx - s * dy, pivot[1] + s * dx + c * dy];
}

/**
 * Hinge pose. t = 0 is the triangle, t = 1 is the square.
 * `swing` is -1 (clockwise); that is the collision-free chain.
 * @returns {{id: string, color: string, ring: number[][]}[]}
 */
export function pose(dissection, t) {
  const phi = dissection.swing * t * Math.PI;
  const P = Object.fromEntries(
    Object.entries(dissection.points).map(([name, rec]) => [name, rec.xy]),
  );
  const D = P.D;
  const E = P.E;
  const K = P.K;
  const applyBlue = (x) => rot(D, phi, x);
  const eImg = applyBlue(E);
  const applyOrange = (x) => rot(eImg, phi, applyBlue(x));
  const kImg = applyOrange(K);
  const applyGreen = (x) => rot(kImg, phi, applyOrange(x));
  const fns = {
    red: (x) => x.slice(),
    blue: applyBlue,
    orange: applyOrange,
    green: applyGreen,
  };
  return dissection.pieces.map((piece) => ({
    id: piece.id,
    color: piece.color,
    ring: piece.vertices.map((name) => fns[piece.id](P[name])),
  }));
}

function orient(ring) {
  return polygonArea(ring) >= 0 ? ring : ring.slice().reverse();
}

function clip(subject, clipper) {
  const inside = (p, a, b) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-12;
  const meet = (p, q, a, b) => {
    const A = b[0] - a[0];
    const B = p[0] - q[0];
    const C = b[1] - a[1];
    const D = p[1] - q[1];
    const den = A * D - B * C;
    if (Math.abs(den) < 1e-15) return p;
    const tt = (A * (p[1] - a[1]) - C * (p[0] - a[0])) / den;
    return [p[0] + (q[0] - p[0]) * tt, p[1] + (q[1] - p[1]) * tt];
  };
  let out = subject;
  for (let i = 0; i < clipper.length; i++) {
    if (out.length === 0) break;
    const a = clipper[i];
    const b = clipper[(i + 1) % clipper.length];
    const inp = out;
    out = [];
    let s = inp[inp.length - 1];
    for (const e of inp) {
      if (inside(e, a, b)) {
        if (!inside(s, a, b)) out.push(meet(s, e, a, b));
        out.push(e);
      } else if (inside(s, a, b)) {
        out.push(meet(s, e, a, b));
      }
      s = e;
    }
  }
  return out;
}

/** Sum of pairwise intersection areas. Shared boundaries contribute ~0. */
export function overlapArea(rings) {
  const polys = rings.map(orient);
  let total = 0;
  for (let i = 0; i < polys.length; i++) {
    for (let j = i + 1; j < polys.length; j++) {
      const inter = clip(polys[i], polys[j]);
      if (inter.length >= 3) total += Math.abs(polygonArea(inter));
    }
  }
  return total;
}

/**
 * Sign of the linear map sending ring A's first corner to ring B's.
 * +1 direct, -1 a flip. Rings must list corresponding vertices.
 */
export function chirality(src, dst) {
  const sx = src[1][0] - src[0][0];
  const sy = src[1][1] - src[0][1];
  const tx = src[2][0] - src[0][0];
  const ty = src[2][1] - src[0][1];
  const ux = dst[1][0] - dst[0][0];
  const uy = dst[1][1] - dst[0][1];
  const vx = dst[2][0] - dst[0][0];
  const vy = dst[2][1] - dst[0][1];
  const detSrc = sx * ty - sy * tx;
  const detDst = ux * vy - uy * vx;
  return Math.sign(detDst / detSrc);
}

export function translateRing(ring, dx, dy) {
  return ring.map(([x, y]) => [x + dx, y + dy]);
}

export function reflectRingY(ring) {
  return ring.map(([x, y]) => [x, -y]);
}
