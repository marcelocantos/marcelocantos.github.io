/**
 * Cabinet oracle in the browser's arithmetic: keyframes, midpoints, MathML.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { chirality, overlapArea, polygonArea, pose, triangulate } from "../shared/dissection.js";
import { exactToMathML } from "../shared/mathml.js";

const AREA_TOL = 1e-9;
const KEY_TOL = 1e-8;
const MID_TOL = 1e-4;

const SLUGS = ["haberdasher", "perigal", "greek-cross", "rectangle-square"];

function load(slug) {
  const path = fileURLToPath(new URL(`../demos/${slug}/pieces.json`, import.meta.url));
  const cabinet = JSON.parse(readFileSync(path, "utf8"));
  return cabinet.dissections.find((item) => item.id === slug);
}

function close(a, b, tol = KEY_TOL) {
  assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
}

describe("exact area typography", () => {
  it("renders the haberdasher pieces as MathML, without a negative radicand", () => {
    const dissection = load("haberdasher");
    for (const piece of dissection.pieces) {
      const math = exactToMathML(piece.area.exact);
      assert.match(math, /<math/);
      assert.match(math, /<msqrt>/);
      assert.equal(math.includes("sqrt(-"), false);
      assert.equal(piece.area.exact.includes("sqrt(-"), false);
    }
    const total = exactToMathML(dissection.triangle_area.exact);
    assert.match(total, /<mfrac>/);
    assert.match(total, /<msqrt>/);
  });
});

describe("cabinet motions", () => {
  for (const slug of SLUGS) {
    it(`${slug} is interior-disjoint at the ends and uses each piece once`, () => {
      const dissection = load(slug);
      const ids = dissection.pieces.map((piece) => piece.id);
      assert.equal(new Set(ids).size, ids.length);
      for (const t of [0, 1]) {
        const placed = pose(dissection, t);
        assert.equal(placed.length, ids.length);
        assert.ok(overlapArea(placed.map((piece) => piece.ring)) < KEY_TOL, `overlap at t=${t}`);
        const sum = placed.reduce((acc, piece) => acc + polygonArea(piece.ring), 0);
        const expected = dissection.triangle_area?.float ?? dissection.area.float;
        close(sum, expected, AREA_TOL);
      }
    });
  }

  it("rigid paths stay disjoint on every keyframe and the midpoint of each segment", () => {
    for (const slug of ["perigal", "greek-cross", "rectangle-square"]) {
      const dissection = load(slug);
      assert.equal(dissection.motion.type, "rigid");
      for (const piece of dissection.pieces) {
        assert.equal(chirality(piece.start, piece.end), 1, piece.id);
        for (const stop of piece.stops) {
          const placed = pose(dissection, stop.t).find((item) => item.id === piece.id);
          for (let i = 0; i < stop.ring.length; i++) {
            close(placed.ring[i][0], stop.ring[i][0]);
            close(placed.ring[i][1], stop.ring[i][1]);
          }
        }
      }
      const times = dissection.samples.slice();
      for (let i = 0; i < dissection.samples.length - 1; i++) {
        times.push((dissection.samples[i] + dissection.samples[i + 1]) / 2);
      }
      for (const t of times) {
        const placed = pose(dissection, t);
        const overlap = overlapArea(placed.map((piece) => piece.ring));
        assert.ok(overlap < MID_TOL, `${slug} overlap ${overlap} at t=${t}`);
        for (const piece of placed) {
          const tris = triangulate(piece.ring);
          const area = tris.reduce((acc, tri) => acc + polygonArea(tri), 0);
          close(area, polygonArea(piece.ring), 1e-6);
        }
      }
    }
  });
});
