/**
 * Unit tests for shared/math.js — imports the shipped module.
 */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  applyOrbitDelta,
  applyPanDelta,
  cameraBasis,
  crossProduct,
  orientedCrossProduct,
  dot,
  dragPointInScreenPlane,
  length,
  normalize,
  orbitPosition,
  parallelogramPositions,
  arrowMetrics,
  rayPlaneIntersect,
} from "../shared/math.js";

describe("crossProduct", () => {
  it("i × j = k", () => {
    const c = crossProduct([1, 0, 0], [0, 1, 0]);
    assert.ok(Math.abs(c[0]) < 1e-12);
    assert.ok(Math.abs(c[1]) < 1e-12);
    assert.ok(Math.abs(c[2] - 1) < 1e-12);
  });

  it("a×b ⟂ a and ⟂ b for non-parallel vectors", () => {
    const a = [1.4, 0.35, 0.2];
    const b = [0.25, 0.2, 1.3];
    const c = crossProduct(a, b);
    assert.ok(Math.abs(dot(c, a)) < 1e-10, `c·a = ${dot(c, a)}`);
    assert.ok(Math.abs(dot(c, b)) < 1e-10, `c·b = ${dot(c, b)}`);
  });

  it("a×b = −(b×a)", () => {
    const a = [2, -1, 0.5];
    const b = [0.3, 1.2, -0.7];
    const ab = crossProduct(a, b);
    const ba = crossProduct(b, a);
    assert.ok(Math.abs(ab[0] + ba[0]) < 1e-12);
    assert.ok(Math.abs(ab[1] + ba[1]) < 1e-12);
    assert.ok(Math.abs(ab[2] + ba[2]) < 1e-12);
  });

  it("|a×b| is the parallelogram area |a||b|sinθ", () => {
    const a = [2, 0, 0];
    const b = [0, 3, 0];
    const area = length(crossProduct(a, b));
    assert.ok(Math.abs(area - 6) < 1e-12);
  });

  it("orientedCrossProduct: LHS is the negation of RHS", () => {
    const a = [1.4, 0.35, 0.2];
    const b = [0.25, 0.2, 1.3];
    const rhs = orientedCrossProduct(a, b, "rhs");
    const lhs = orientedCrossProduct(a, b, "lhs");
    assert.ok(Math.abs(rhs[0] + lhs[0]) < 1e-12);
    assert.ok(Math.abs(rhs[1] + lhs[1]) < 1e-12);
    assert.ok(Math.abs(rhs[2] + lhs[2]) < 1e-12);
    assert.ok(Math.abs(length(rhs) - length(lhs)) < 1e-12);
    // Default / rhs matches standard crossProduct
    const std = crossProduct(a, b);
    assert.ok(Math.abs(std[0] - rhs[0]) < 1e-12);
  });
});

describe("parallelogramPositions", () => {
  it("includes origin, a, a+b, b", () => {
    const a = [1, 0, 0];
    const b = [0, 2, 0];
    const p = parallelogramPositions(a, b);
    // second vertex is a
    assert.equal(p[3], 1);
    assert.equal(p[4], 0);
    // third is a+b
    assert.equal(p[6], 1);
    assert.equal(p[7], 2);
    // last of second triangle is b
    assert.equal(p[15], 0);
    assert.equal(p[16], 2);
  });
});

describe("arrowMetrics", () => {
  it("tip length equals input length for varying magnitudes", () => {
    for (const L of [0.2, 0.5, 1.0, 1.15, 1.83, 3.5, 6]) {
      const m = arrowMetrics(L);
      assert.ok(
        Math.abs(m.tip - L) < 1e-12,
        `tip ${m.tip} !== length ${L}`,
      );
    }
  });

  it("cross-product magnitude is not forced to a constant tip", () => {
    const a1 = [1, 0, 0];
    const b1 = [0, 1, 0];
    const a2 = [2, 0, 0];
    const b2 = [0, 3, 0];
    const L1 = length(crossProduct(a1, b1)); // 1
    const L2 = length(crossProduct(a2, b2)); // 6
    assert.ok(Math.abs(L1 - 1) < 1e-12);
    assert.ok(Math.abs(L2 - 6) < 1e-12);
    assert.ok(Math.abs(arrowMetrics(L1).tip - 1) < 1e-12);
    assert.ok(Math.abs(arrowMetrics(L2).tip - 6) < 1e-12);
    assert.ok(arrowMetrics(L2).tip > arrowMetrics(L1).tip * 5);
  });
});

describe("orbit / pan", () => {
  it("applyOrbitDelta changes yaw on horizontal drag", () => {
    const next = applyOrbitDelta(0.2, 0.1, 100, 0, 0.01);
    assert.ok(next.yaw > 0.2);
    assert.equal(next.pitch, 0.1);
  });

  it("applyOrbitDelta changes pitch on vertical drag", () => {
    const next = applyOrbitDelta(0.2, 0.1, 0, 50, 0.01);
    assert.ok(next.pitch > 0.1);
  });

  it("applyPanDelta moves target along camera right/up", () => {
    const target = [0, 0, 0];
    const right = [1, 0, 0];
    const up = [0, 1, 0];
    const next = applyPanDelta(target, right, up, 10, 0, 0.1);
    // screen-right → target moves left (−right)
    assert.ok(next[0] < 0);
    assert.equal(next[1], 0);
  });

  it("orbitPosition lies on sphere about target", () => {
    const t = [1, 2, 3];
    const p = orbitPosition(t, 0.4, 0.2, 5);
    const d = length([p[0] - t[0], p[1] - t[1], p[2] - t[2]]);
    assert.ok(Math.abs(d - 5) < 1e-10);
  });
});

describe("screen-plane endpoint drag", () => {
  it("rayPlaneIntersect hits plane through origin", () => {
    const eye = [0, 0, 5];
    const dir = normalize([0, 0, -1]);
    const hit = rayPlaneIntersect(eye, dir, [0, 0, 0], [0, 0, 1]);
    assert.ok(hit);
    assert.ok(Math.abs(hit[2]) < 1e-10);
  });

  it("dragPointInScreenPlane returns a point near the original plane", () => {
    const eye = [3, 2, 4];
    const target = [0, 0, 0];
    const point = [1, 0.5, 0.2];
    // NDC center should stay near plane of point
    const next = dragPointInScreenPlane(
      eye,
      target,
      point,
      0,
      0,
      (42 * Math.PI) / 180,
      1,
    );
    assert.ok(next, "expected intersection");
    const { forward } = cameraBasis(eye, target);
    // displacement from original point should be mostly in plane ⟂ view
    const delta = [next[0] - point[0], next[1] - point[1], next[2] - point[2]];
    // For center ray, result may move; plane normal ≈ eye-point
    const n = normalize([eye[0] - point[0], eye[1] - point[1], eye[2] - point[2]]);
    // next should lie on plane: n·(next - point) ≈ 0 when hit from same plane...
    // Actually hit is ON the plane through point with normal n, so n·(next-point)=0
    const err = n[0] * (next[0] - point[0]) + n[1] * (next[1] - point[1]) + n[2] * (next[2] - point[2]);
    assert.ok(Math.abs(err) < 1e-8, `plane error ${err}`);
    void forward;
    void delta;
  });

  it("nonzero NDC moves the endpoint away from original", () => {
    const eye = [0, 0, 6];
    const target = [0, 0, 0];
    const point = [0.5, 0.5, 0];
    const a = dragPointInScreenPlane(eye, target, point, 0, 0, Math.PI / 4, 1);
    const b = dragPointInScreenPlane(eye, target, point, 0.4, -0.2, Math.PI / 4, 1);
    assert.ok(a && b);
    const dist = length([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    assert.ok(dist > 0.05, `expected movement, got ${dist}`);
  });
});
