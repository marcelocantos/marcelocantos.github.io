/**
 * Hinged haberdasher: drag the slider and the four pieces swing, still
 * hinged, from equilateral triangle to square.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { mountDissection } from "../../shared/dissection-view.js";

export const meta = {
  title: "Haberdasher: triangle to square",
  description:
    "Dudeney's four-piece hinged dissection. The pieces swing from an equilateral triangle to a square of the same area, without flipping.",
  layout: "single",
  footer: "Slider: hinge the pieces · Drag: rotate · Shift+drag: pan · R: reset view",
};

export function mount(ctx) {
  return mountDissection(ctx, { id: "haberdasher", jsonUrl: new URL("./pieces.json", import.meta.url) });
}
