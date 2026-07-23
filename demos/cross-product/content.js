/**
 * Visualise a×b and b×a with independent screen-plane endpoint drags.
 * |a×b| equals the area of the parallelogram spanned by a and b.
 * Handedness toggle flips cross-product polarity (LHS = −RHS).
 */
import * as THREE from "three";
import {
  add,
  length,
  orientedCrossProduct,
  parallelogramPositions,
} from "../../shared/math.js";
import { makeArrow, updateArrow } from "../../shared/shapes.js";

export const meta = {
  title: "Cross product: a×b and b×a",
  description:
    "Drag endpoints of a (orange) and b (cyan). Toggle RHS/LHS: left-handed cross products reverse direction while keeping the same magnitude (parallelogram area).",
  layout: "single",
  footer: "Handles: drag a / b tips · Drag: rotate · Shift+drag: pan · Buttons: handedness",
};

const ORIGIN = [0, 0, 0];

export function mount(ctx) {
  const panel = ctx.panels[0];
  const root = panel.root;

  // Mutable tip positions (from origin)
  let a = [1.4, 0.35, 0.2];
  let b = [0.25, 0.2, 1.3];
  /** @type {'rhs'|'lhs'} */
  let handedness = "rhs";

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
    <div class="sub" style="margin-top:0.25rem">Parallelogram area = |a×b| = cross-product arrow length</div>
    <div class="sub" id="handedness-readout" style="margin-top:0.2rem;color:#c7d0dc"></div>
    <div class="sub" id="area-readout" style="margin-top:0.2rem;color:#c7d0dc"></div>
    <div class="controls" role="group" aria-label="Coordinate system handedness">
      <button type="button" data-hand="rhs" class="active">Right-handed (RHS)</button>
      <button type="button" data-hand="lhs">Left-handed (LHS)</button>
    </div>
  `;
  panel.dom.appendChild(legend);
  const areaReadout = legend.querySelector("#area-readout");
  const handReadout = legend.querySelector("#handedness-readout");
  const buttons = [...legend.querySelectorAll("button[data-hand]")];

  function setHandedness(next) {
    if (next !== "rhs" && next !== "lhs") return;
    handedness = next;
    for (const btn of buttons) {
      btn.classList.toggle("active", btn.dataset.hand === handedness);
    }
    recompute();
  }

  for (const btn of buttons) {
    btn.addEventListener("pointerdown", (e) => {
      // Don't start orbit drag when clicking controls.
      e.stopPropagation();
    });
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      setHandedness(btn.dataset.hand);
    });
  }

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
    // Oriented cross product: LHS flips polarity vs standard RHS.
    const axb = orientedCrossProduct(a, b, handedness);
    const bxa = orientedCrossProduct(b, a, handedness);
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
    if (handReadout) {
      handReadout.textContent =
        handedness === "rhs"
          ? "Handedness: RHS (right-hand rule — mathematics / OpenGL / Three.js)"
          : "Handedness: LHS (left-hand rule — DirectX / Unity style; cross product flipped)";
    }
    if (areaReadout) {
      areaReadout.textContent =
        `|a|=${lenA.toFixed(2)}  |b|=${lenB.toFixed(2)}  ` +
        `|a×b|=${area.toFixed(3)}  (tips: ${lenAxB.toFixed(3)} / ${lenBxA.toFixed(3)})`;
    }
    if (typeof window !== "undefined") {
      window.__crossProductState = {
        a: a.slice(),
        b: b.slice(),
        axb,
        bxa,
        area,
        handedness,
        arrowLengths: { a: lenA, b: lenB, axb: lenAxB, bxa: lenBxA },
      };
      window.__crossProductSetAB = (na, nb) => {
        a = na.slice();
        b = nb.slice();
        recompute();
      };
      window.__crossProductSetHandedness = setHandedness;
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
