#!/usr/bin/env python3
# Copyright 2026 Marcelo Cantos
# SPDX-License-Identifier: Apache-2.0
"""Headless frames of the haberdasher demo, plus per-colour pixel masks.

Writes PNGs under demos/haberdasher/frames/ (gitignored). Fails if a
piece colour is missing, if a pixel is solidly two piece colours at
once, or if a piece's pixel count jumps between the triangle, the
midpoint and the square.
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
FRAMES = REPO / "demos" / "haberdasher" / "frames"
PORT = 8771
POSES = (0, 0.5, 1)
# Piece colours are far apart (nearest pair is ~150 in RGB). A pixel
# within this distance of two of them would be an overlap, not an
# antialiased edge.
SOLID = 40
# Face-on perspective still changes a count by a few percent as a
# piece swings away from the optical axis. A real overlap moves a
# count by much more than this.
COUNT_BAND = 0.08
AREA_BAND = 0.06


def wait_for_server(proc: subprocess.Popen, url: str) -> None:
    for _ in range(50):
        if proc.poll() is not None:
            raise RuntimeError(f"demo server exited {proc.returncode}")
        try:
            with urllib.request.urlopen(url, timeout=0.5) as resp:
                if resp.status == 200:
                    return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError("demo server did not answer")


def parse_hex(value: str) -> tuple[int, int, int]:
    value = value.removeprefix("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))


def masks(path: Path, colors: dict[str, tuple[int, int, int]]):
    image = Image.open(path).convert("RGB")
    counts = {name: 0 for name in colors}
    overlap = 0
    for pixel in image.get_flattened_data():
        dists = sorted(
            (((pixel[0] - rgb[0]) ** 2 + (pixel[1] - rgb[1]) ** 2 + (pixel[2] - rgb[2]) ** 2) ** 0.5, name)
            for name, rgb in colors.items()
        )
        if dists[0][0] < SOLID and dists[1][0] < SOLID:
            overlap += 1
        elif dists[0][0] < SOLID:
            counts[dists[0][1]] += 1
    return counts, overlap, image.size


def main() -> None:
    cabinet = json.loads((REPO / "demos" / "haberdasher" / "pieces.json").read_text())
    dissection = next(item for item in cabinet["dissections"] if item["id"] == "haberdasher")
    colors = {piece["id"]: parse_hex(piece["color"]) for piece in dissection["pieces"]}
    areas = {piece["id"]: piece["area"]["float"] for piece in dissection["pieces"]}
    area_sum = sum(areas.values())

    FRAMES.mkdir(parents=True, exist_ok=True)
    url_root = f"http://127.0.0.1:{PORT}/demos/haberdasher/"
    proc = subprocess.Popen(
        [sys.executable, "scripts/demos", "serve", "--port", str(PORT)],
        cwd=REPO,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    try:
        wait_for_server(proc, url_root)
        with sync_playwright() as pw:
            # Default headless Chromium composites WebGL off the screenshot
            # path on this Mac, so the canvas comes back white. Software GL
            # puts the same frame in the capture.
            browser = pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-webgl"])
            page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            errors: list[str] = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            taken = {}
            for t in POSES:
                page.goto(f"{url_root}?t={t}", wait_until="networkidle")
                page.wait_for_selector("canvas")
                page.wait_for_selector("[data-area]")
                page.wait_for_function(
                    "(expected) => document.querySelector('#hinge')?.value === expected",
                    arg=f"{t}",
                )
                page.evaluate(
                    "() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))"
                )
                canvas = page.locator("canvas")
                dest = FRAMES / f"t{t}.png"
                canvas.screenshot(path=str(dest))
                page.screenshot(path=str(FRAMES / f"page-t{t}.png"))
                taken[t] = dest
                text = page.locator("[data-area]").inner_text()
                if "√3/4" not in text:
                    raise SystemExit(f"area readout missing exact value: {text}")
                overflow = page.evaluate(
                    "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
                )
                if overflow > 1:
                    raise SystemExit(f"page overflows horizontally by {overflow}px at t={t}")

            # Narrow viewport: the readout stays on screen and the page does not scroll sideways.
            mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
            mobile.goto(f"{url_root}?t=0.5", wait_until="networkidle")
            mobile.wait_for_selector("[data-area]")
            mobile.screenshot(path=str(FRAMES / "page-mobile.png"))
            box = mobile.locator("[data-area]").bounding_box()
            if box is None or box["width"] < 40 or box["x"] < -1 or box["x"] + box["width"] > 395:
                raise SystemExit(f"area readout is off the mobile viewport: {box}")
            slider = mobile.locator("#hinge").bounding_box()
            if slider is None or slider["width"] < 40:
                raise SystemExit(f"hinge slider is not usable on mobile: {slider}")
            mobile_overflow = mobile.evaluate(
                "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
            )
            if mobile_overflow > 1:
                raise SystemExit(f"mobile page overflows horizontally by {mobile_overflow}px")
            browser.close()
        if errors:
            raise SystemExit("page errors:\n" + "\n".join(errors))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

    series = {}
    for t, path in taken.items():
        counts, overlap, size = masks(path, colors)
        print(f"t={t} size={size} overlap={overlap} counts={counts}")
        if overlap:
            raise SystemExit(f"{path.name} has {overlap} pixels solidly two piece colours")
        if any(n < 800 for n in counts.values()):
            raise SystemExit(f"{path.name} is missing a piece colour: {counts}")
        total = sum(counts.values())
        for name, count in counts.items():
            fraction = count / total
            expected = areas[name] / area_sum
            if abs(fraction - expected) > AREA_BAND:
                raise SystemExit(
                    f"{path.name} {name} fraction {fraction:.3f} vs area {expected:.3f}"
                )
        series[t] = counts

    for name in colors:
        samples = [series[t][name] for t in POSES]
        lo, hi = min(samples), max(samples)
        if hi > lo * (1 + COUNT_BAND):
            raise SystemExit(f"{name} pixel count is not stable: {dict(zip(POSES, samples))}")
    print("masks ok")


if __name__ == "__main__":
    main()
