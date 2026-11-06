/**
 * Dudeney's three-piece cut of a 9×4 rectangle into a square of side 6.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { mountDissection } from "../../shared/dissection-view.js";

export const meta = {
  title: "9×4 rectangle to square",
  description:
    "Dudeney's three-piece rectangle-to-square cut, in the parallel case: a 9 by 4 rectangle becomes a square of side 6.",
  layout: "single",
  footer: "Slider: move the pieces · Drag: rotate · Shift+drag: pan · R: reset view",
};

export function mount(ctx) {
  return mountDissection(ctx, { id: "rectangle-square", jsonUrl: new URL("./pieces.json", import.meta.url) });
}
