/**
 * One viewer for every dissection in the cabinet.
 *
 * Pieces are built in the shell camera's screen plane. A rigid record
 * follows its stops; a hinged record swings its chain. Area text is the
 * exact oracle, set in local MathML.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { cameraBasis, orbitPosition } from "./math.js";
import { pose, triangulate } from "./dissection.js";
import { exactToMathML } from "./mathml.js";

const SHELL_YAW = 0.55;
const SHELL_PITCH = 0.28;
const SHELL_TARGET = [0, 0.1, 0];
const THICKNESS = 0.035;
const FIT_RADIUS = 1.75;

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

function add3(a, b, s) {
  return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
}

function sampleTimes(dissection) {
  if (dissection.samples?.length) return dissection.samples;
  return [0, 0.5, 1];
}

function boundsOf(dissection) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const t of sampleTimes(dissection)) {
    for (const piece of pose(dissection, t)) {
      for (const [x, y] of piece.ring) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

/**
 * Flat prism. The cap is an ear-clip, so a reflex corner does not fan
 * across the rest of the piece.
 * @param {typeof import("three")} THREE
 */
function makePrism(THREE, worldTris, forward, depth, color) {
  const positions = [];
  const push = (p) => positions.push(p[0], p[1], p[2]);
  for (const tri of worldTris) {
    push(tri[0]);
    push(tri[1]);
    push(tri[2]);
    const back = tri.map((p) => add3(p, forward, -depth));
    push(back[0]);
    push(back[2]);
    push(back[1]);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      push(tri[i]);
      push(back[i]);
      push(tri[j]);
      push(tri[j]);
      push(back[i]);
      push(back[j]);
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  return new THREE.Mesh(geom, mat);
}

function totalExact(dissection) {
  return dissection.triangle_area?.exact ?? dissection.area.exact;
}

function sliderEnds(dissection) {
  if (dissection.slider?.length === 2) return dissection.slider;
  return ["Triangle", "Square"];
}

/**
 * @param {{ panels: {root: object, dom: HTMLElement}[], THREE: object }} ctx
 * @param {{ id: string, jsonUrl: URL }} options
 */
export async function mountDissection(ctx, options) {
  const panel = ctx.panels[0];
  const { THREE } = ctx;
  const response = await fetch(options.jsonUrl);
  if (!response.ok) throw new Error(`pieces.json ${response.status}`);
  const cabinet = await response.json();
  const dissection = cabinet.dissections.find((item) => item.id === options.id);
  if (!dissection) throw new Error(`${options.id} missing from pieces.json`);

  const eye = orbitPosition(SHELL_TARGET, SHELL_YAW, SHELL_PITCH, 6);
  const { forward, right, up } = cameraBasis(eye, SHELL_TARGET);
  const box = boundsOf(dissection);
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  const halfDiag = Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2;
  const scale = FIT_RADIUS / halfDiag;

  function toWorld(x, y) {
    const dx = (x - cx) * scale;
    const dy = (y - cy) * scale;
    return [
      SHELL_TARGET[0] + dx * right[0] + dy * up[0],
      SHELL_TARGET[1] + dx * right[1] + dy * up[1],
      SHELL_TARGET[2] + dx * right[2] + dy * up[2],
    ];
  }

  const params = new URLSearchParams(window.location.search);
  let t = Number(params.get("t") ?? "0");
  if (!Number.isFinite(t)) t = 0;
  t = Math.min(1, Math.max(0, t));

  const meshes = new Map();
  function rebuild(at) {
    for (const piece of pose(dissection, at)) {
      const tris = triangulate(piece.ring).map((tri) => tri.map(([x, y]) => toWorld(x, y)));
      const existing = meshes.get(piece.id);
      if (existing) {
        panel.root.remove(existing);
        existing.geometry.dispose();
        existing.material.dispose();
      }
      const mesh = makePrism(THREE, tris, forward, THICKNESS, hexToInt(piece.color));
      mesh.name = piece.id;
      panel.root.add(mesh);
      meshes.set(piece.id, mesh);
    }
  }
  rebuild(t);

  const exact = totalExact(dissection);
  const [left, rightLabel] = sliderEnds(dissection);
  const areaLines = dissection.pieces
    .map((piece) => {
      const label = piece.letters ? `${piece.id} (${piece.letters})` : piece.id;
      return `<div data-piece-area="${piece.area.exact}"><span style="color:${piece.color}">■</span> ${label} ${exactToMathML(piece.area.exact)}</div>`;
    })
    .join("");
  const note = dissection.hinges
    ? `Four pieces, each once. Hinges ${dissection.hinges.join(", ")}.`
    : "Each piece once. The motion is rigid.";

  const badge = document.createElement("div");
  badge.className = "badge";
  badge.innerHTML = `
    <h2>Areas</h2>
    <div class="sub">
      <div class="hab-eq" data-area="${exact}">${exactToMathML(exact)}</div>
      <div class="piece-areas">
        ${areaLines}
        <div>${note}</div>
      </div>
    </div>
    <div class="controls">
      <label>${left} <input id="hinge" type="range" min="0" max="1" step="any" value="${t}" aria-label="Move from ${left} to ${rightLabel}"> ${rightLabel}</label>
    </div>
    <details class="cite">
      <summary>Construction</summary>
      <p data-citation>${dissection.citation}</p>
    </details>
  `;
  panel.dom.appendChild(badge);
  const slider = badge.querySelector("#hinge");
  const onInput = () => {
    t = Number(slider.value);
    rebuild(t);
  };
  slider.addEventListener("input", onInput);

  return {
    dispose() {
      slider.removeEventListener("input", onInput);
      badge.remove();
      for (const mesh of meshes.values()) {
        panel.root.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
