/**
 * Side-by-side left- and right-handed coordinate systems.
 */
import * as THREE from "three";
import { makeArrow } from "../../shared/shapes.js";

export const meta = {
  title: "LHS vs RHS coordinate systems",
  description:
    "Same +X (red) and +Y (green). Handedness is the direction of +Z (blue): RHS toward you at rest; LHS away.",
  layout: "split",
  footer: "Drag: rotate · Shift+drag: pan",
};

function makeTriad(zSign) {
  const root = new THREE.Group();
  root.add(makeArrow(THREE, [0, 0, 0], [1.45, 0, 0], 0xff4d4d));
  root.add(makeArrow(THREE, [0, 0, 0], [0, 1.45, 0], 0x3ddc84));
  root.add(makeArrow(THREE, [0, 0, 0], [0, 0, zSign * 1.45], 0x4da3ff));

  const origin = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.2, roughness: 0.35 }),
  );
  root.add(origin);

  // Chiral wedge in +X,+Y,+Z octant
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.7, 0);
  shape.lineTo(0.7, 0.3);
  shape.lineTo(0.3, 0.7);
  shape.lineTo(0, 0.7);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false });
  if (zSign < 0) geom.scale(1, 1, -1);
  const wedge = new THREE.Mesh(
    geom,
    new THREE.MeshStandardMaterial({
      color: 0xf0c674,
      metalness: 0.25,
      roughness: 0.4,
      side: THREE.DoubleSide,
    }),
  );
  root.add(wedge);

  const label = (text, color, pos) => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const c = canvas.getContext("2d");
    c.font = "bold 84px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.strokeStyle = "rgba(0,0,0,0.55)";
    c.lineWidth = 10;
    c.strokeText(text, size / 2, size / 2 + 4);
    c.fillStyle = color;
    c.fillText(text, size / 2, size / 2 + 4);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spr = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
    );
    spr.scale.set(0.28, 0.28, 0.28);
    spr.position.set(...pos);
    return spr;
  };
  root.add(label("X", "#ff6b6b", [1.65, 0, 0]));
  root.add(label("Y", "#5eeba0", [0, 1.65, 0]));
  root.add(label("Z", "#6bb6ff", [0, 0, zSign * 1.65]));

  const badge = document.createElement("div");
  badge.className = "badge";
  return { root, badge };
}

export function mount(ctx) {
  if (ctx.layout !== "split" || ctx.panels.length < 2) {
    throw new Error("coordinate-systems requires split layout with 2 panels");
  }

  const lhs = makeTriad(-1);
  const rhs = makeTriad(1);
  ctx.panels[0].root.add(lhs.root);
  ctx.panels[1].root.add(rhs.root);

  // Badges
  for (const [panel, title, sub] of [
    [ctx.panels[0], "LHS — left-handed", "DirectX / Unity world default style"],
    [ctx.panels[1], "RHS — right-handed", "OpenGL / Three.js / mathematics default"],
  ]) {
    const el = document.createElement("div");
    el.className = "badge";
    el.innerHTML = `<h2>${title}</h2><div class="sub">${sub}</div>`;
    panel.dom.appendChild(el);
  }

  return {
    dispose() {},
  };
}
