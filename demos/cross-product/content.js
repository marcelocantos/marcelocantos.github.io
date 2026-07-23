/**
 * Visualise a×b and b×a with independent screen-plane endpoint drags.
 */
import * as THREE from "three";
import { crossProduct, length, scale } from "../../shared/math.js";
import { makeArrow, updateArrow } from "../../shared/shapes.js";

export const meta = {
  title: "Cross product: a×b and b×a",
  description:
    "Manipulate vectors a (orange) and b (cyan) by dragging endpoints. Magenta a×b and yellow b×a are orthogonal to both; they point opposite ways.",
  layout: "single",
  footer: "Handles: drag a / b tips · Drag: rotate · Shift+drag: pan",
};

const ORIGIN = [0, 0, 0];

export function mount(ctx) {
  const panel = ctx.panels[0];
  const root = panel.root;

  // Mutable tip positions (from origin)
  let a = [1.4, 0.35, 0.2];
  let b = [0.25, 0.2, 1.3];

  const arrowA = makeArrow(THREE, ORIGIN, a, 0xff8c42);
  const arrowB = makeArrow(THREE, ORIGIN, b, 0x4ecdc4);
  const arrowAxB = makeArrow(THREE, ORIGIN, [0, 1, 0], 0xff66cc);
  const arrowBxA = makeArrow(THREE, ORIGIN, [0, 1, 0], 0xffe66d);
  root.add(arrowA, arrowB, arrowAxB, arrowBxA);

  const origin = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  root.add(origin);

  // Right-angle markers at origin between a and axb, etc. (thin arcs optional — skip)
  const legend = document.createElement("div");
  legend.className = "badge";
  legend.innerHTML = `
    <h2>Vectors</h2>
    <div class="sub"><span style="color:#ff8c42">■</span> a &nbsp;
      <span style="color:#4ecdc4">■</span> b &nbsp;
      <span style="color:#ff66cc">■</span> a×b &nbsp;
      <span style="color:#ffe66d">■</span> b×a</div>
  `;
  panel.dom.appendChild(legend);

  function recompute() {
    let axb = crossProduct(a, b);
    let bxa = crossProduct(b, a);
    // Scale for visibility while preserving direction
    const scaleTo = (v, targetLen = 1.15) => {
      const L = length(v);
      if (L < 1e-8) return [0, 0.01, 0];
      return scale(v, targetLen / L);
    };
    axb = scaleTo(axb);
    bxa = scaleTo(bxa);
    updateArrow(arrowA, ORIGIN, a);
    updateArrow(arrowB, ORIGIN, b);
    updateArrow(arrowAxB, ORIGIN, axb);
    updateArrow(arrowBxA, ORIGIN, bxa);
  }
  recompute();

  ctx.registerHandle({
    getPoint: () => a.slice(),
    setPoint: (p) => {
      a = p;
      recompute();
    },
    color: 0xff8c42,
    radius: 0.1,
  });
  ctx.registerHandle({
    getPoint: () => b.slice(),
    setPoint: (p) => {
      b = p;
      recompute();
    },
    color: 0x4ecdc4,
    radius: 0.1,
  });

  return {
    onHandleChange() {
      recompute();
    },
  };
}
