/**
 * Small Three.js drawing helpers for demo content modules.
 */
import * as THREE from "three";

/**
 * Arrow from origin along `dir` (world vector, not necessarily unit).
 * @param {typeof THREE} THREE
 * @param {[number,number,number]} from
 * @param {[number,number,number]} to
 * @param {number} color
 */
export function makeArrow(THREE, from, to, color, opts = {}) {
  const group = new THREE.Group();
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-8) return group;

  const shaftRadius = opts.shaftRadius ?? 0.028;
  const headLen = Math.min(opts.headLen ?? 0.18, len * 0.35);
  const headRadius = opts.headRadius ?? 0.07;
  const shaftLen = Math.max(len - headLen, 0.01);

  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.15,
    roughness: 0.45,
    emissive: color,
    emissiveIntensity: 0.1,
  });

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 14),
    mat,
  );
  shaft.position.y = shaftLen / 2;

  const head = new THREE.Mesh(
    new THREE.ConeGeometry(headRadius, headLen, 16),
    mat,
  );
  head.position.y = shaftLen + headLen / 2;

  const local = new THREE.Group();
  local.add(shaft, head);
  // Cylinder default +Y → orient toward `to - from`
  const dir = new THREE.Vector3(dx, dy, dz).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir,
  );
  local.quaternion.copy(quat);
  group.add(local);
  group.position.set(from[0], from[1], from[2]);
  group.userData = { mat, shaft, head, local };
  return group;
}

/**
 * Update arrow geometry endpoints without recreating materials.
 */
export function updateArrow(group, from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  group.position.set(from[0], from[1], from[2]);
  if (len < 1e-8) {
    group.visible = false;
    return;
  }
  group.visible = true;
  const headLen = Math.min(0.18, len * 0.35);
  const shaftLen = Math.max(len - headLen, 0.01);
  const { shaft, head, local } = group.userData;
  if (shaft && head && local) {
    shaft.geometry.dispose();
    shaft.geometry = new THREE.CylinderGeometry(0.028, 0.028, shaftLen, 14);
    shaft.position.y = shaftLen / 2;
    head.geometry.dispose();
    head.geometry = new THREE.ConeGeometry(0.07, headLen, 16);
    head.position.y = shaftLen + headLen / 2;
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    local.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }
}

export function makeAxisTriad(THREE, zSign = 1) {
  const root = new THREE.Group();
  const axis = (color, rot) => {
    const g = makeArrow(THREE, [0, 0, 0], [0, 1.4, 0], color);
    g.rotation.copy(rot);
    return g;
  };
  // X
  const x = makeArrow(THREE, [0, 0, 0], [1.4, 0, 0], 0xff4d4d);
  const y = makeArrow(THREE, [0, 0, 0], [0, 1.4, 0], 0x3ddc84);
  const z = makeArrow(THREE, [0, 0, 0], [0, 0, zSign * 1.4], 0x4da3ff);
  root.add(x, y, z);
  return root;
}
