/**
 * Shared demo shell: Three.js bootstrap, aspect framing, orbit rotate,
 * Shift-pan, content loader, and screen-plane endpoint handles.
 */
import * as THREE from "three";
import {
  applyOrbitDelta,
  applyPanDelta,
  cameraBasis,
  dragPointInScreenPlane,
  framingDistance,
  orbitPosition,
} from "./math.js";

const BASE_VFOV_DEG = 42;
const FRAME_RADIUS = 2.35;
const MIN_DIST = 3.0;
const MAX_DIST = 16;
const ORBIT_SPEED = 0.0075;
const PAN_SPEED = 0.0045;
const HANDLE_HIT_PX = 18;

/**
 * @param {{ contentUrl: string, metaUrl?: string }} opts
 */
export async function boot(opts) {
  const app = document.getElementById("app");
  if (!app) throw new Error("#app missing");

  // Resolve relative to the demo page (not shared/shell.js).
  const base = document.baseURI || window.location.href;
  const contentUrl = new URL(opts.contentUrl, base).href;
  const metaUrl = opts.metaUrl ? new URL(opts.metaUrl, base).href : null;

  let meta = {};
  if (metaUrl) {
    try {
      meta = await (await fetch(metaUrl)).json();
    } catch (e) {
      console.warn("meta.json load failed", e);
    }
  }

  const contentMod = await import(contentUrl);
  const contentMeta = contentMod.meta || {};
  const title = contentMeta.title || meta.title || "Demo";
  const description = contentMeta.description || meta.description || "";
  const layout = contentMeta.layout || meta.layout || "single";
  const footerHint =
    contentMeta.footer ||
    meta.footer ||
    "Drag: rotate · Shift+drag: pan · Handles: drag endpoints";

  document.title = title;

  app.innerHTML = `
    <header>
      <h1 id="demo-title"></h1>
      <p id="demo-desc"></p>
    </header>
    <div id="panels" class="${layout === "split" ? "split" : ""}"></div>
    <footer>
      <span id="demo-footer"></span>
      <span><kbd>R</kbd> reset view</span>
    </footer>
  `;
  document.getElementById("demo-title").textContent = title;
  document.getElementById("demo-desc").textContent = description;
  document.getElementById("demo-footer").textContent = footerHint;

  const panelsEl = document.getElementById("panels");
  const panelCount = layout === "split" ? 2 : 1;
  /** @type {ReturnType<typeof makePanel>[]} */
  const panels = [];

  // Shared orbit state (single-panel). Split demos use per-panel local rotation groups.
  let yaw = 0.55;
  let pitch = 0.28;
  let target = [0, 0.1, 0];
  let radius = 6;

  for (let i = 0; i < panelCount; i++) {
    panels.push(makePanel(panelsEl, i));
  }

  /** @type {{ mesh: THREE.Mesh, getPoint: () => [number,number,number], setPoint: (p: [number,number,number]) => void, panelIndex: number }[]} */
  const handles = [];

  const ctx = {
    THREE,
    layout,
    panels: panels.map((p) => ({
      index: p.index,
      scene: p.scene,
      camera: p.camera,
      renderer: p.renderer,
      root: p.root,
      dom: p.dom,
    })),
    /**
     * Register a draggable endpoint. Dragging moves the point in a plane
     * parallel to the screen through its current position.
     * @param {{ getPoint: () => [number,number,number], setPoint: (p: [number,number,number]) => void, color?: number, radius?: number, panelIndex?: number }} h
     */
    registerHandle(h) {
      const panelIndex = h.panelIndex ?? 0;
      const panel = panels[panelIndex];
      const geom = new THREE.SphereGeometry(h.radius ?? 0.09, 20, 16);
      const mat = new THREE.MeshStandardMaterial({
        color: h.color ?? 0xffcc66,
        metalness: 0.2,
        roughness: 0.4,
        emissive: h.color ?? 0xffcc66,
        emissiveIntensity: 0.15,
      });
      const mesh = new THREE.Mesh(geom, mat);
      panel.root.add(mesh);
      const rec = {
        mesh,
        getPoint: h.getPoint,
        setPoint: h.setPoint,
        panelIndex,
      };
      handles.push(rec);
      syncHandle(rec);
      return () => {
        panel.root.remove(mesh);
        geom.dispose();
        mat.dispose();
        const i = handles.indexOf(rec);
        if (i >= 0) handles.splice(i, 1);
      };
    },
    setTitle(t) {
      document.getElementById("demo-title").textContent = t;
      document.title = t;
    },
    setDescription(d) {
      document.getElementById("demo-desc").textContent = d;
    },
  };

  let contentApi = null;
  try {
    contentApi = (await contentMod.mount(ctx)) || {};
  } catch (err) {
    console.error(err);
    app.insertAdjacentHTML(
      "beforeend",
      `<pre id="error">${String(err && err.stack ? err.stack : err)}</pre>`,
    );
    return;
  }

  function syncHandle(rec) {
    const p = rec.getPoint();
    rec.mesh.position.set(p[0], p[1], p[2]);
  }

  function syncAllHandles() {
    for (const h of handles) syncHandle(h);
  }

  function applyCamera(panel) {
    const rect = panel.dom.getBoundingClientRect();
    const aspect =
      Math.max(1, rect.width) / Math.max(1, rect.height);
    const vFov = THREE.MathUtils.degToRad(BASE_VFOV_DEG);
    let dist = framingDistance(FRAME_RADIUS, vFov, aspect);
    dist = THREE.MathUtils.clamp(dist, MIN_DIST, MAX_DIST);
    // Prefer orbit radius when user has zoomed via orbit; keep framing as baseline.
    radius = Math.max(radius, dist * 0.85);
    const eye = orbitPosition(target, yaw, pitch, radius);
    panel.camera.fov = BASE_VFOV_DEG;
    panel.camera.aspect = aspect;
    panel.camera.position.set(eye[0], eye[1], eye[2]);
    panel.camera.lookAt(target[0], target[1], target[2]);
    panel.camera.near = Math.max(0.05, radius / 100);
    panel.camera.far = Math.max(100, radius * 20);
    panel.camera.updateProjectionMatrix();
  }

  function resizePanel(panel) {
    // Measure the panel's layout box (overflow:hidden + absolute canvas),
    // not the canvas intrinsic size.
    const rect = panel.dom.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    if (w === 0 || h === 0) return;
    applyCamera(panel);
    panel.renderer.setSize(w, h, false);
  }

  function resizeAll() {
    for (const p of panels) resizePanel(p);
  }

  window.addEventListener("resize", resizeAll);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => resizeAll());
    for (const p of panels) ro.observe(p.dom);
  }
  resizeAll();

  // --- pointer interaction ---
  const drag = {
    mode: null, // 'orbit' | 'pan' | 'handle'
    panel: null,
    lastX: 0,
    lastY: 0,
    handle: null,
  };

  function ndcFromEvent(panel, e) {
    const rect = panel.dom.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    return { x, y, rect };
  }

  function pickHandle(panel, e) {
    const { x, y, rect } = ndcFromEvent(panel, e);
    const cam = panel.camera;
    let best = null;
    let bestDist = HANDLE_HIT_PX;
    for (const h of handles) {
      if (h.panelIndex !== panel.index) continue;
      const p = h.getPoint();
      const v = new THREE.Vector3(p[0], p[1], p[2]).project(cam);
      const sx = ((v.x + 1) / 2) * rect.width;
      const sy = ((-v.y + 1) / 2) * rect.height;
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    // silence unused
    void x;
    void y;
    return best;
  }

  function onPointerDown(panel, e) {
    if (e.button !== 0) return;
    const handle = pickHandle(panel, e);
    if (handle) {
      drag.mode = "handle";
      drag.handle = handle;
      panel.dom.classList.add("dragging-handle");
    } else if (e.shiftKey) {
      drag.mode = "pan";
    } else {
      drag.mode = "orbit";
    }
    drag.panel = panel;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    panel.dom.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!drag.mode || !drag.panel) return;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    const panel = drag.panel;

    if (drag.mode === "orbit") {
      const next = applyOrbitDelta(yaw, pitch, dx, dy, ORBIT_SPEED);
      yaw = next.yaw;
      pitch = next.pitch;
      for (const p of panels) applyCamera(p);
    } else if (drag.mode === "pan") {
      const eye = orbitPosition(target, yaw, pitch, radius);
      const { right, up } = cameraBasis(eye, target);
      target = applyPanDelta(target, right, up, dx, dy, PAN_SPEED * (radius / 6));
      for (const p of panels) applyCamera(p);
    } else if (drag.mode === "handle" && drag.handle) {
      const { x, y } = ndcFromEvent(panel, e);
      const eyeArr = [
        panel.camera.position.x,
        panel.camera.position.y,
        panel.camera.position.z,
      ];
      const pt = drag.handle.getPoint();
      const vFov = THREE.MathUtils.degToRad(panel.camera.fov);
      const next = dragPointInScreenPlane(
        eyeArr,
        target,
        pt,
        x,
        y,
        vFov,
        panel.camera.aspect,
      );
      if (next) {
        drag.handle.setPoint(next);
        syncHandle(drag.handle);
        contentApi.onHandleChange?.(drag.handle);
      }
    }
  }

  function onPointerUp(e) {
    if (!drag.panel) return;
    drag.panel.dom.classList.remove("dragging-handle");
    drag.panel.dom.releasePointerCapture?.(e.pointerId);
    drag.mode = null;
    drag.panel = null;
    drag.handle = null;
  }

  for (const p of panels) {
    p.dom.addEventListener("pointerdown", (e) => onPointerDown(p, e));
  }
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  function resetView() {
    yaw = 0.55;
    pitch = 0.28;
    target = [0, 0.1, 0];
    radius = 6;
    for (const p of panels) applyCamera(p);
    contentApi.onReset?.();
  }
  window.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") resetView();
  });

  function animate() {
    requestAnimationFrame(animate);
    contentApi.update?.(1 / 60);
    syncAllHandles();
    for (const p of panels) {
      p.renderer.render(p.scene, p.camera);
    }
  }
  animate();
}

function makePanel(parent, index) {
  const dom = document.createElement("div");
  dom.className = "panel";
  dom.dataset.panel = String(index);
  parent.appendChild(dom);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f1115);

  const camera = new THREE.PerspectiveCamera(BASE_VFOV_DEG, 1, 0.1, 200);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  dom.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xdde7ff, 0x1a1f2a, 1.05);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(3, 5, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.35);
  fill.position.set(-3, 1, -2);
  scene.add(fill);

  const root = new THREE.Group();
  scene.add(root);

  // Subtle grid in XZ (ground)
  const grid = new THREE.GridHelper(6, 12, 0x2a3140, 0x2a3140);
  grid.material.transparent = true;
  grid.material.opacity = 0.45;
  root.add(grid);

  return { index, dom, scene, camera, renderer, root };
}
