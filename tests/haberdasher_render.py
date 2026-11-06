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


DEMOS = (
    ("haberdasher", (0, 0.5, 1), True),
    ("perigal", (0, 0.25, 0.5, 0.75, 1), False),
    ("greek-cross", (0, 0.25, 0.5, 0.75, 1), False),
    ("rectangle-square", (0, 0.25, 0.5, 0.75, 1), False),
)
THUMBS = REPO / "demos" / "dissections" / "thumbs"
# A piece that is present still covers hundreds of pixels when the camera
# fits the whole path. Zero is a missing colour. 800 was the haberdasher
# floor, where four pieces fill the frame.
MIN_PIXELS = 800


def check_math(page, slug: str) -> None:
    """Chromium's MathML innerText drops the radical glyph and stacks a fraction.

    The laid-out ``msqrt`` box is the check that the radical was drawn.
    """
    text = page.locator("[data-area]").inner_text()
    info = page.evaluate(
        """() => {
          const root = document.querySelector('[data-area] math');
          const sqrt = root.querySelector('msqrt');
          const box = sqrt ? sqrt.getBoundingClientRect() : {width: 0, height: 0};
          return {
            sqrts: root.querySelectorAll('msqrt').length,
            fracs: root.querySelectorAll('mfrac').length,
            sqrtWidth: box.width,
            sqrtHeight: box.height,
            pieces: [...document.querySelectorAll('[data-piece-area]')].map((el) => ({
              exact: el.getAttribute('data-piece-area'),
              text: el.innerText,
              sqrts: el.querySelectorAll('msqrt').length,
            })),
          };
        }"""
    )
    print(f"{slug} area text: {text!r}")
    if any("sqrt(-" in piece["exact"] for piece in info["pieces"]):
        raise SystemExit(f"{slug} still stores a negative radicand")
    if slug == "haberdasher":
        if text != "3\n4":
            raise SystemExit(f"area readout is not √3/4: {text!r}")
        if info["sqrts"] != 1 or info["fracs"] != 1 or info["sqrtWidth"] < 2 or info["sqrtHeight"] < 2:
            raise SystemExit(f"√3/4 did not lay out: {info}")
        by_exact = {piece["exact"]: piece for piece in info["pieces"]}
        green = by_exact["sqrt(4*sqrt(3) - 3)/32"]
        red = by_exact["(5*sqrt(3) - sqrt(4*sqrt(3) - 3)*(sqrt(3) + 1))/32"]
        if green["sqrts"] != 2 or "4\n·\n3\n-\n3\n32" not in green["text"]:
            raise SystemExit(f"green area did not render: {green}")
        if red["sqrts"] != 4 or not red["text"].rstrip().endswith("32"):
            raise SystemExit(f"red area did not render: {red}")
        return
    exact = page.locator("[data-area]").get_attribute("data-area")
    if exact and "/" not in exact and "sqrt" not in exact and text != exact:
        raise SystemExit(f"{slug} area text {text!r} != {exact}")
    for piece in info["pieces"]:
        if "/" in piece["exact"] and "sqrt" not in piece["exact"]:
            num, den = piece["exact"].split("/")
            if f"{num}\n{den}" not in piece["text"]:
                raise SystemExit(f"{slug} fraction did not render: {piece}")


def shoot(page, slug: str, poses, frames: Path) -> dict[float, Path]:
    url_root = f"http://127.0.0.1:{PORT}/demos/{slug}/"
    taken = {}
    frames.mkdir(parents=True, exist_ok=True)
    for t in poses:
        page.goto(f"{url_root}?t={t}", wait_until="networkidle")
        page.wait_for_selector("canvas")
        page.wait_for_selector("[data-area] math", state="attached")
        page.wait_for_function(
            "(expected) => document.querySelector('#hinge')?.value === expected",
            arg=f"{t}",
        )
        page.evaluate(
            "() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))"
        )
        dest = frames / f"t{t}.png"
        # The badge sits on top of the canvas. Hide it so the thumbnail
        # crop is the pieces, not the legend.
        page.evaluate("() => { const b = document.querySelector('.badge'); if (b) b.style.visibility = 'hidden'; }")
        page.locator("canvas").screenshot(path=str(dest))
        page.evaluate("() => { const b = document.querySelector('.badge'); if (b) b.style.visibility = ''; }")
        page.screenshot(path=str(frames / f"page-t{t}.png"))
        taken[t] = dest
        check_math(page, slug)
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
        )
        if overflow > 1:
            raise SystemExit(f"{slug} overflows horizontally by {overflow}px at t={t}")
    return taken


def check_mobile(browser, slug: str, frames: Path) -> None:
    mobile = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    mobile.goto(f"http://127.0.0.1:{PORT}/demos/{slug}/?t=0.5", wait_until="networkidle")
    mobile.wait_for_selector("[data-area]")
    mobile.screenshot(path=str(frames / "page-mobile.png"))
    box = mobile.locator("[data-area]").bounding_box()
    if box is None or box["width"] < 40 or box["x"] < -1 or box["x"] + box["width"] > 395:
        raise SystemExit(f"{slug} area readout is off the mobile viewport: {box}")
    slider = mobile.locator("#hinge").bounding_box()
    if slider is None or slider["width"] < 40 or slider["y"] < 0 or slider["y"] > 844:
        raise SystemExit(f"{slug} hinge slider is not usable on mobile: {slider}")
    mobile_overflow = mobile.evaluate(
        "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
    )
    if mobile_overflow > 1:
        raise SystemExit(f"{slug} mobile page overflows horizontally by {mobile_overflow}px")
    mobile.close()


def crop_figure(src: Path, dest: Path) -> None:
    """Keep the coloured pieces, not the empty canvas around them."""
    image = Image.open(src).convert("RGB")
    pixels = image.load()
    width, height = image.size
    minx, miny, maxx, maxy = width, height, 0, 0
    for y in range(height):
        for x in range(width):
            red, green, blue = pixels[x, y]
            # The floor grid is bright enough to span the canvas and dim
            # enough to be grey. Piece colours are saturated.
            if max(red, green, blue) - min(red, green, blue) < 50 or max(red, green, blue) < 80:
                continue
            minx = min(minx, x)
            miny = min(miny, y)
            maxx = max(maxx, x)
            maxy = max(maxy, y)
    if maxx <= minx or maxy <= miny:
        raise SystemExit(f"{src} has no coloured figure to thumbnail")
    pad = 16
    box = (
        max(0, minx - pad),
        max(0, miny - pad),
        min(width, maxx + pad + 1),
        min(height, maxy + pad + 1),
    )
    image.crop(box).save(dest)


def check_masks(slug: str, taken, colors, areas, stable: bool) -> None:
    area_sum = sum(areas.values())
    series = {}
    for t, path in taken.items():
        counts, overlap, size = masks(path, colors)
        print(f"{slug} t={t} size={size} overlap={overlap} counts={counts}")
        if overlap:
            raise SystemExit(f"{slug} {path.name} has {overlap} pixels solidly two piece colours")
        if any(n < MIN_PIXELS for n in counts.values()):
            raise SystemExit(f"{slug} {path.name} is missing a piece colour: {counts}")
        # End arrangements carry the area oracle. Intermediate frames of a
        # long excursion are checked for overlap and for every colour.
        if stable or t in (0, 1):
            total = sum(counts.values())
            for name, count in counts.items():
                fraction = count / total
                expected = areas[name] / area_sum
                if abs(fraction - expected) > AREA_BAND:
                    raise SystemExit(
                        f"{slug} {path.name} {name} fraction {fraction:.3f} vs area {expected:.3f}"
                    )
        series[t] = counts
    if stable:
        for name in colors:
            samples = [series[t][name] for t in taken]
            lo, hi = min(samples), max(samples)
            if hi > lo * (1 + COUNT_BAND):
                raise SystemExit(f"{slug} {name} pixel count is not stable: {dict(zip(taken, samples))}")


def main() -> None:
    THUMBS.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(
        [sys.executable, "scripts/demos", "serve", "--port", str(PORT)],
        cwd=REPO,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    try:
        wait_for_server(proc, f"http://127.0.0.1:{PORT}/demos/haberdasher/")
        with sync_playwright() as pw:
            # Default headless Chromium composites WebGL off the screenshot
            # path on this Mac, so the canvas comes back white. Software GL
            # puts the same frame in the capture.
            browser = pw.chromium.launch(args=["--use-angle=swiftshader", "--enable-webgl"])
            page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
            errors: list[str] = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            captured = []
            for slug, poses, stable in DEMOS:
                cabinet = json.loads((REPO / "demos" / slug / "pieces.json").read_text())
                dissection = next(item for item in cabinet["dissections"] if item["id"] == slug)
                colors = {piece["id"]: parse_hex(piece["color"]) for piece in dissection["pieces"]}
                areas = {piece["id"]: piece["area"]["float"] for piece in dissection["pieces"]}
                frames = REPO / "demos" / slug / "frames"
                taken = shoot(page, slug, poses, frames)
                check_mobile(browser, slug, frames)
                crop_figure(taken[0], THUMBS / f"{slug}.png")
                captured.append((slug, taken, colors, areas, stable))
            (REPO / "demos" / "dissections" / "frames").mkdir(parents=True, exist_ok=True)
            page.goto(f"http://127.0.0.1:{PORT}/demos/dissections/", wait_until="networkidle")
            page.screenshot(path=str(REPO / "demos" / "dissections" / "frames" / "cabinet-page.png"))
            images = page.locator("a.card img")
            if images.count() != 4:
                raise SystemExit(f"cabinet page has {images.count()} thumbnails")
            loaded = page.evaluate(
                """() => [...document.querySelectorAll('a.card img')].map((img) => img.naturalWidth)"""
            )
            if any(width < 20 for width in loaded):
                raise SystemExit(f"cabinet thumbnails did not load: {loaded}")
            overflow = page.evaluate(
                "() => document.documentElement.scrollWidth - document.documentElement.clientWidth"
            )
            if overflow > 1:
                raise SystemExit(f"cabinet page overflows by {overflow}px")
            browser.close()
        if errors:
            raise SystemExit("page errors:\n" + "\n".join(errors))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()

    for slug, taken, colors, areas, stable in captured:
        check_masks(slug, taken, colors, areas, stable)
    print("masks ok")


if __name__ == "__main__":
    main()
