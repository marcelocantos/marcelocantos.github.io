/**
 * Dudeney's Greek cross, slid onto a square of side sqrt(5).
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { mountDissection } from "../../shared/dissection-view.js";

export const meta = {
  title: "Greek cross to square",
  description:
    "Dudeney's four-piece Greek cross. The square's side is the vector (2, 1) from a re-entrant corner, and the pieces translate onto it.",
  layout: "single",
  footer: "Slider: move the pieces · Drag: rotate · Shift+drag: pan · R: reset view",
};

export function mount(ctx) {
  return mountDissection(ctx, { id: "greek-cross", jsonUrl: new URL("./pieces.json", import.meta.url) });
}
