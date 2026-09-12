import { test, expect } from "@playwright/test";

test("demo panel canvas fills its panel box", async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });

  await page.goto("/demos/cross-product/");
  await page.waitForFunction(() => window.__crossProductState != null, null, {
    timeout: 30_000,
  });

  const metrics = await page.evaluate(() => {
    const canvas = document.querySelector("#panels canvas");
    const panel = document.querySelector("#panels .panel");
    if (!canvas || !panel) {
      return { missing: true };
    }
    const canvasBox = canvas.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    return {
      missing: false,
      canvas: { x: canvasBox.x, y: canvasBox.y, w: canvasBox.width, h: canvasBox.height },
      panel: { x: panelBox.x, y: panelBox.y, w: panelBox.width, h: panelBox.height },
      buffer: { w: canvas.width, h: canvas.height },
      dpr,
    };
  });

  expect(metrics.missing, "canvas and .panel must exist under #panels").toBe(false);
  expect(Math.abs(metrics.canvas.x - metrics.panel.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(metrics.canvas.y - metrics.panel.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(metrics.canvas.w - metrics.panel.w)).toBeLessThanOrEqual(1);
  expect(Math.abs(metrics.canvas.h - metrics.panel.h)).toBeLessThanOrEqual(1);
  // shell.js floors the CSS box, then setPixelRatio (capped at 2) sizes the buffer.
  expect(metrics.buffer.w).toBe(Math.max(1, Math.floor(metrics.panel.w)) * metrics.dpr);
  expect(metrics.buffer.h).toBe(Math.max(1, Math.floor(metrics.panel.h)) * metrics.dpr);
  expect(pageErrors, `pageerror: ${pageErrors.join(" | ")}`).toEqual([]);
  expect(consoleErrors, `console.error: ${consoleErrors.join(" | ")}`).toEqual([]);
});

test("handedness toggle flips a×b polarity", async ({ page }) => {
  await page.goto("/demos/cross-product/");
  await page.waitForFunction(() => window.__crossProductState != null, null, {
    timeout: 30_000,
  });

  const before = await page.evaluate(() => window.__crossProductState.axb);
  await page.evaluate(() => window.__crossProductSetHandedness("lhs"));
  const after = await page.evaluate(() => window.__crossProductState);

  expect(after.handedness).toBe("lhs");
  const dot =
    before[0] * after.axb[0] + before[1] * after.axb[1] + before[2] * after.axb[2];
  expect(dot).toBeLessThan(0);
});
