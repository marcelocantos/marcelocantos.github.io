/**
 * Hinged haberdasher: drag the slider and the four pieces swing, still
 * hinged, from equilateral triangle to square. Area text is the oracle
 * (triangle = square = sum of the pieces), not a measurement of the mesh.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { cameraBasis, orbitPosition } from "../../shared/math.js";
import { pose } from "./geometry.js";

export const meta = {
  title: "Haberdasher: triangle to square",
  description:
    "Dudeney's four-piece hinged dissection. The pieces swing from an equilateral triangle to a square of the same area, without flipping.",
  layout: "single",
  footer: "Slider: hinge the pieces · Drag: rotate · Shift+drag: pan · R: reset view",
};

// shell.js initial orbit. The pieces are built in that camera's screen
// plane so a headless frame at rest sees them face-on.
const SHELL_YAW = 0.55;
const SHELL_PITCH = 0.28;
const SHELL_TARGET = [0, 0.1, 0];
const THICKNESS = 0.035;
// Half-diagonal of the posed figure, in world units, kept inside the
// shell's frame radius of 2.35.
const FIT_RADIUS = 1.75;

function hexToInt(hex) {
  return Number.parseInt(hex.slice(1), 16);
}

function boundsOf(dissection) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const t of [0, 0.5, 1]) {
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

function add3(a, b, s) {
  return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
}

/**
 * Flat prism for a convex ring. Front cap faces the camera.
 * @param {typeof import("three")} THREE
 */
function makePrism(THREE, worldRing, forward, depth, color) {
  const n = worldRing.length;
  const back = worldRing.map((p) => add3(p, forward, -depth));
  const positions = [];
  const push = (p) => positions.push(p[0], p[1], p[2]);
  for (let i = 1; i < n - 1; i++) {
    push(worldRing[0]);
    push(worldRing[i]);
    push(worldRing[i + 1]);
  }
  for (let i = 1; i < n - 1; i++) {
    push(back[0]);
    push(back[i + 1]);
    push(back[i]);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    push(worldRing[i]);
    push(back[i]);
    push(worldRing[j]);
    push(worldRing[j]);
    push(back[i]);
    push(back[j]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geom, mat);
}

function formatArea(exact, value) {
  const shown = exact.includes("sqrt") ? exact.replaceAll("sqrt", "√").replaceAll("**", "^") : exact;
  return `${shown} = ${value.toFixed(6)}`;
}

export async function mount(ctx) {
  const panel = ctx.panels[0];
  const { THREE } = ctx;
  const response = await fetch(new URL("./pieces.json", import.meta.url));
  if (!response.ok) throw new Error(`pieces.json ${response.status}`);
  const cabinet = await response.json();
  const dissection = cabinet.dissections.find((d) => d.id === "haberdasher");
  if (!dissection) throw new Error("haberdasher missing from pieces.json");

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
    const placed = pose(dissection, at);
    for (const piece of placed) {
      const ring = piece.ring.map(([x, y]) => toWorld(x, y));
      const existing = meshes.get(piece.id);
      if (existing) {
        panel.root.remove(existing);
        existing.geometry.dispose();
      }
      const mesh = makePrism(THREE, ring, forward, THICKNESS, hexToInt(piece.color));
      mesh.name = piece.id;
      panel.root.add(mesh);
      meshes.set(piece.id, mesh);
    }
  }
  rebuild(t);

  const badge = document.createElement("div");
  badge.className = "badge";
  const areaLines = dissection.pieces
    .map(
      (piece) =>
        `<div><span style="color:${piece.color}">■</span> ${piece.id} (${piece.letters}) ${formatArea(piece.area.exact, piece.area.float)}</div>`,
    )
    .join("");
  badge.innerHTML = `
    <style>
      .hab-eq { font-weight: 600; color: #e8eaed; }
      .hab-areas { font-family: ui-monospace, ui-monospace, monospace; font-size: 0.68rem; line-height: 1.35; max-height: 26vh; overflow: auto; pointer-events: auto; margin-top: 0.35rem; }
      .hab-areas div { overflow-wrap: anywhere; }
      #hinge { width: min(12rem, 42vw); vertical-align: middle; }
    </style>
    <h2>Areas</h2>
    <div class="sub">
      <div class="hab-eq" data-area="${dissection.triangle_area.exact}">Triangle = square = √3/4 = ${dissection.triangle_area.float.toFixed(6)}</div>
      <div class="hab-areas">
        ${areaLines}
        <div>Four pieces, each once. Hinges ${dissection.hinges.join(", ")}.</div>
      </div>
    </div>
    <div class="controls">
      <label>Triangle <input id="hinge" type="range" min="0" max="1" step="0.001" value="${t}" aria-label="Hinge from triangle to square"> Square</label>
    </div>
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
