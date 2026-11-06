/**
 * Perigal's 3–4–5 dissection. Two quadrilaterals half-turn; the rest translate.
 *
 * Copyright 2026 Marcelo Cantos
 * SPDX-License-Identifier: Apache-2.0
 */
import { mountDissection } from "../../shared/dissection-view.js";

export const meta = {
  title: "Perigal: 3–4–5 to the hypotenuse",
  description:
    "Henry Perigal's dissection of the squares on the legs of a 3–4–5 triangle. Two pieces half-turn in a clear disk; the others translate. Not a hinge.",
  layout: "single",
  footer: "Slider: move the pieces · Drag: rotate · Shift+drag: pan · R: reset view",
};

export function mount(ctx) {
  return mountDissection(ctx, { id: "perigal", jsonUrl: new URL("./pieces.json", import.meta.url) });
}
