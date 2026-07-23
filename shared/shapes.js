/**
 * Small Three.js drawing helpers for demo content modules.
 */
import * as THREE from "three";
import { arrowMetrics } from "./math.js";

export { arrowMetrics } from "./math.js";

/**
 * Arrow from `from` to `to`. Length is ||to - from|| (not unit-normalized).
 */
export function makeArrow(THREE, from, to, color, opts = {}) {
  const group = new THREE.Group();
  const shaftRadius = opts.shaftRadius ?? 0.028;
  const headRadius = opts.headRadius ?? 0.07;
  const headLenMax = opts.headLen ?? 0.18;

  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.15,
    roughness: 0.45,
    emissive: color,
    emissiveIntensity: 0.1,
  });

  // Unit-height placeholders; updateArrow sets real sizes.
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(shaftRadius, shaftRadius, 1, 14),
    mat,
  );
  const head = new THREE.Mesh(
    new THREE.ConeGeometry(headRadius, 1, 16),
    mat,
  );
  const local = new THREE.Group();
  local.add(shaft, head);
  group.add(local);

  Object.assign(group.userData, {
    kind: "arrow",
    mat,
    shaft,
    head,
    local,
    shaftRadius,
    headRadius,
    headLenMax,
  });

  updateArrow(group, from, to);
  return group;
}

/**
 * Update arrow so the tip sits exactly at `to` (length ||to-from||).
 */
export function updateArrow(group, from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);

  group.position.set(from[0], from[1], from[2]);

  const ud = group.userData;
  if (ud.kind !== "arrow" || !ud.shaft || !ud.head || !ud.local) {
    return len;
  }

  if (len < 1e-8) {
    group.visible = false;
    ud.lastLength = 0;
    return 0;
  }
  group.visible = true;

  const { headLen, shaftLen, tip } = arrowMetrics(len, ud.headLenMax ?? 0.18);
  ud.lastLength = tip;

  // Rebuild geometries for correct non-scaled proportions.
  ud.shaft.geometry.dispose();
  ud.shaft.geometry = new THREE.CylinderGeometry(
    ud.shaftRadius,
    ud.shaftRadius,
    shaftLen,
    14,
  );
  ud.shaft.position.set(0, shaftLen / 2, 0);

  ud.head.geometry.dispose();
  ud.head.geometry = new THREE.ConeGeometry(ud.headRadius, headLen, 16);
  ud.head.position.set(0, shaftLen + headLen / 2, 0);

  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  ud.local.scale.set(1, 1, 1);
  ud.local.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  ud.local.updateMatrix();
  group.updateMatrixWorld(true);

  return tip;
}
