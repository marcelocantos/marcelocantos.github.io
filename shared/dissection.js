/**
 * Poses for a dissection cabinet record.
 *
 * A hinged chain (the haberdasher) swings each piece about the image of
 * the previous hinge. A rigid record carries explicit stops: between two
 * stops the first vertex moves in a straight line and the piece rotates
 * about that vertex by `turn` (0 or pi).
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */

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

function hingePose(dissection, t) {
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

function turnOf(value) {
  if (value === "pi") return Math.PI;
  if (value === "-pi" || value === "-1*pi") return -Math.PI;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function rigid(from, to, turn, u) {
  const ax = from[0][0];
  const ay = from[0][1];
  const bx = to[0][0];
  const by = to[0][1];
  const phi = turn * u;
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return from.map(([x, y]) => {
    const dx = x - ax;
    const dy = y - ay;
    return [
      ax + c * dx - s * dy + u * (bx - ax),
      ay + s * dx + c * dy + u * (by - ay),
    ];
  });
}

function rigidPose(dissection, t) {
  return dissection.pieces.map((piece) => {
    const stops = piece.stops;
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1].t + 1e-12) i += 1;
    const a = stops[i];
    const b = stops[Math.min(i + 1, stops.length - 1)];
    const span = b.t - a.t;
    let u = span === 0 ? 1 : (t - a.t) / span;
    if (u < 0) u = 0;
    if (u > 1) u = 1;
    return {
      id: piece.id,
      color: piece.color,
      ring: rigid(a.ring, b.ring, turnOf(a.turn), u),
    };
  });
}

/**
 * Pose at t in [0, 1]. Hinged dissections use the chain; rigid ones use stops.
 * @returns {{id: string, color: string, ring: number[][]}[]}
 */
export function pose(dissection, t) {
  if (dissection.motion?.type === "rigid") return rigidPose(dissection, t);
  return hingePose(dissection, t);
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

function turn2d(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/**
 * Ear clip of a simple polygon. Collinear vertices are dropped.
 * A vertex on a candidate ear blocks it, so a clipped remainder
 * cannot collapse onto an edge.
 * @returns {number[][][]}
 */
export function triangulate(ring) {
  let poly = ring.map((p) => [p[0], p[1]]);
  if (polygonArea(poly) < 0) poly.reverse();
  const tris = [];
  let guard = 0;
  while (poly.length > 3) {
    guard += 1;
    if (guard > 80) throw new Error("ear clip stuck");
    const n = poly.length;
    let clipped = false;
    for (let i = 0; i < n; i++) {
      const a = poly[(i - 1 + n) % n];
      const b = poly[i];
      const c = poly[(i + 1) % n];
      const turn = turn2d(a, b, c);
      if (turn < -1e-12) continue;
      if (Math.abs(turn) <= 1e-12) {
        poly.splice(i, 1);
        clipped = true;
        break;
      }
      const blocked = poly.some((p) => {
        if (p === a || p === b || p === c) return false;
        return turn2d(a, b, p) >= -1e-12 && turn2d(b, c, p) >= -1e-12 && turn2d(c, a, p) >= -1e-12;
      });
      if (blocked) continue;
      tris.push([a, b, c]);
      poly.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) throw new Error("no ear");
  }
  if (poly.length === 3 && Math.abs(turn2d(poly[0], poly[1], poly[2])) > 1e-12) tris.push(poly);
  return tris;
}
