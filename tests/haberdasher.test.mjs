/**
 * Area oracle for the haberdasher demo. Imports the shipped geometry
 * module and the cabinet JSON the page renders.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  chirality,
  constructPoints,
  overlapArea,
  polygonArea,
  pose,
  reflectRingY,
  translateRing,
} from "../demos/haberdasher/geometry.js";

const jsonPath = fileURLToPath(new URL("../demos/haberdasher/pieces.json", import.meta.url));
const cabinet = JSON.parse(readFileSync(jsonPath, "utf8"));
const dissection = cabinet.dissections.find((d) => d.id === "haberdasher");

const AREA_TOL = 1e-12;
const OVERLAP_TOL = 1e-9;
const POINT_TOL = 1e-9;

function close(a, b, tol = POINT_TOL) {
  assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
}

describe("haberdasher construction", () => {
  it("JSON matches the compass construction", () => {
    const built = constructPoints();
    for (const [name, point] of Object.entries(built)) {
      const stored = dissection.points[name].xy;
      close(point[0], stored[0]);
      close(point[1], stored[1]);
    }
  });

  it("uses four pieces once each, hinged D-E-K, clockwise", () => {
    assert.equal(dissection.pieces.length, 4);
    assert.deepEqual(
      dissection.pieces.map((p) => p.id),
      ["red", "blue", "orange", "green"],
    );
    assert.deepEqual(dissection.hinges, ["D", "E", "K"]);
    assert.equal(dissection.swing, -1);
    const ids = new Set(dissection.pieces.map((p) => p.id));
    assert.equal(ids.size, 4);
  });
});

describe("haberdasher areas", () => {
  const triangleArea = (Math.sqrt(3) / 4);
  const squareSide = 3 ** 0.25 / 2;

  it("triangle, square and the four pieces have one area", () => {
    const at0 = pose(dissection, 0);
    const sum = at0.reduce((acc, piece) => acc + polygonArea(piece.ring), 0);
    close(sum, triangleArea, AREA_TOL);
    close(dissection.triangle_area.float, triangleArea, AREA_TOL);
    close(dissection.square_side.float, squareSide, AREA_TOL);
    close(sum, dissection.square_side.float ** 2, AREA_TOL);
    for (const piece of at0) {
      const stored = dissection.pieces.find((p) => p.id === piece.id);
      close(polygonArea(piece.ring), stored.area.float, AREA_TOL);
    }
  });

  it("both endpoints are interior-disjoint and the square pose matches the JSON", () => {
    for (const t of [0, 1]) {
      const placed = pose(dissection, t);
      assert.ok(overlapArea(placed.map((p) => p.ring)) < OVERLAP_TOL, `overlap at t=${t}`);
    }
    const square = pose(dissection, 1);
    for (const piece of square) {
      const stored = dissection.pieces.find((p) => p.id === piece.id);
      for (let i = 0; i < piece.ring.length; i++) {
        close(piece.ring[i][0], stored.square[i][0]);
        close(piece.ring[i][1], stored.square[i][1]);
      }
    }
  });

  it("the midpoint of the clockwise swing does not overlap", () => {
    const mid = pose(dissection, 0.5);
    assert.ok(overlapArea(mid.map((p) => p.ring)) < OVERLAP_TOL);
  });

  it("each piece keeps its orientation", () => {
    const start = pose(dissection, 0);
    const end = pose(dissection, 1);
    for (let i = 0; i < start.length; i++) {
      assert.equal(chirality(start[i].ring, end[i].ring), 1, start[i].id);
    }
  });

  it("a shifted piece fails the disjointness check", () => {
    const placed = pose(dissection, 0);
    const rings = placed.map((p) => p.ring);
    const green = rings.find((_, i) => placed[i].id === "green");
    rings[placed.findIndex((p) => p.id === "green")] = translateRing(green, 0.05, 0.05);
    assert.ok(overlapArea(rings) > 1e-4);
  });

  it("a reflected piece fails the orientation check", () => {
    const start = pose(dissection, 0).find((p) => p.id === "green");
    const end = pose(dissection, 1).find((p) => p.id === "green");
    assert.equal(chirality(start.ring, reflectRingY(end.ring)), -1);
  });
});
