/**
 * Visualise a×b and b×a with independent screen-plane endpoint drags.
 * |a×b| equals the area of the parallelogram spanned by a and b.
 */
import * as THREE from "three";
import {
  add,
  crossProduct,
  length,
  parallelogramPositions,
} from "../../shared/math.js";
import { makeArrow, updateArrow } from "../../shared/shapes.js";

export const meta = {
  title: "Cross product: a×b and b×a",
  description:
    "Drag endpoints of a (orange) and b (cyan). The shaded parallelogram has area |a×b|; magenta a×b and yellow b×a have that length and are orthogonal to both (oppositely directed).",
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

  const paraGeom = new THREE.BufferGeometry();
  paraGeom.setAttribute(
    "position",
    new THREE.BufferAttribute(parallelogramPositions(a, b), 3),
  );
  paraGeom.computeVertexNormals();
  const paraMat = new THREE.MeshStandardMaterial({
    color: 0x8b9dc3,
    transparent: true,
    opacity: 0.35,
    metalness: 0.1,
    roughness: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const paraMesh = new THREE.Mesh(paraGeom, paraMat);
  root.add(paraMesh);

  const edgeGeom = new THREE.BufferGeometry();
  const edgeMat = new THREE.LineBasicMaterial({
    color: 0xb8c4e0,
    transparent: true,
    opacity: 0.85,
  });
  const edges = new THREE.LineLoop(edgeGeom, edgeMat);
  root.add(edges);

  const origin = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  root.add(origin);

  const legend = document.createElement("div");
  legend.className = "badge";
  legend.innerHTML = `
    <h2>Vectors</h2>
    <div class="sub"><span style="color:#ff8c42">■</span> a &nbsp;
      <span style="color:#4ecdc4">■</span> b &nbsp;
      <span style="color:#ff66cc">■</span> a×b &nbsp;
      <span style="color:#ffe66d">■</span> b×a</div>
    <div class="sub" style="margin-top:0.25rem">Shaded parallelogram area = |a×b| = length of cross-product arrows</div>
    <div class="sub" id="area-readout" style="margin-top:0.2rem;color:#c7d0dc"></div>
  `;
  panel.dom.appendChild(legend);
  const areaReadout = legend.querySelector("#area-readout");

  function updateParallelogram() {
    const pos = parallelogramPositions(a, b);
    paraGeom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    paraGeom.computeVertexNormals();
    paraGeom.attributes.position.needsUpdate = true;
    paraGeom.computeBoundingSphere();

    const ab = add(a, b);
    edgeGeom.setAttribute(
      "position",
      new THREE.BufferAttribute(
        new Float32Array([
          0, 0, 0,
          a[0], a[1], a[2],
          ab[0], ab[1], ab[2],
          b[0], b[1], b[2],
        ]),
        3,
      ),
    );
    edgeGeom.attributes.position.needsUpdate = true;
  }

  function recompute() {
    // Length of a×b is the parallelogram area — tip is at the true vector, not unit length.
    const axb = crossProduct(a, b);
    const bxa = crossProduct(b, a);
    const area = length(axb);
    const lenA = updateArrow(arrowA, ORIGIN, a);
    const lenB = updateArrow(arrowB, ORIGIN, b);
    let lenAxB = 0;
    let lenBxA = 0;
    if (area < 1e-8) {
      arrowAxB.visible = false;
      arrowBxA.visible = false;
    } else {
      arrowAxB.visible = true;
      arrowBxA.visible = true;
      lenAxB = updateArrow(arrowAxB, ORIGIN, axb);
      lenBxA = updateArrow(arrowBxA, ORIGIN, bxa);
    }
    updateParallelogram();
    if (areaReadout) {
      areaReadout.textContent =
        `|a|=${lenA.toFixed(2)}  |b|=${lenB.toFixed(2)}  ` +
        `|a×b|=${area.toFixed(3)}  (arrow tips: ${lenAxB.toFixed(3)} / ${lenBxA.toFixed(3)})`;
    }
    // Debug surface for tests / console checks
    if (typeof window !== "undefined") {
      window.__crossProductState = {
        a: a.slice(),
        b: b.slice(),
        axb,
        bxa,
        area,
        arrowLengths: { a: lenA, b: lenB, axb: lenAxB, bxa: lenBxA },
      };
      window.__crossProductSetAB = (na, nb) => {
        a = na.slice();
        b = nb.slice();
        recompute();
      };
    }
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
