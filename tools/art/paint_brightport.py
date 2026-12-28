#!/usr/bin/env python3
"""Repaint Brightport's four 180x320 background layers inside its atlas.

Only the bg_* rectangles change; the JSON sidecar and every other sprite stay
as they are. Output is deterministic, so it is safe to run again.

    python3 tools/art/paint_brightport.py
"""
import json
import random
from pathlib import Path

from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[2] / "src" / "art" / "assets"
W, H = 180, 320
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))

INK = "#2a211c"
CREAM = "#f7efe1"
GOLD = "#f2b63c"
BRICK = "#b44a32"
TEAL = "#2f8f83"


def rgb(value):
    return tuple(int(value[i : i + 2], 16) for i in (1, 3, 5)) + (255,)


def layer():
    image = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    return image, ImageDraw.Draw(image)


def box(d, x, y, w, h, colour):
    if w > 0 and h > 0:
        d.rectangle((x, y, x + w - 1, y + h - 1), fill=rgb(colour))


def gradient(image, top, stops):
    """Ordered-dither gradient: stops is [(y, colour), ...]."""
    px = image.load()
    for (y0, c0), (y1, c1) in zip(stops, stops[1:]):
        for y in range(max(y0, top), y1):
            t = (y - y0) / (y1 - y0)
            for x in range(W):
                # Hold each colour flat for a while so dithering stays in a band.
                k = min(1.0, max(0.0, (t - 0.55) / 0.45))
                px[x, y] = rgb(c1 if k * 16 > BAYER[y % 4][x % 4] else c0)


def cloud(d, x, y, parts):
    for dx, dy, w, h in parts:
        box(d, x + dx, y + dy, w, h, "#fff6e4")
    base = max(dy + h for _, dy, _, h in parts)
    left = min(dx for dx, _, _, _ in parts)
    right = max(dx + w for dx, _, w, _ in parts)
    box(d, x + left, y + base - 2, right - left, 2, "#f3d3ae")


def sky():
    image, d = layer()
    gradient(image, 0, [(0, "#4f93bd"), (70, "#63a9c6"), (92, "#88c3c6"),
                        (108, "#bcd9bd"), (118, "#f4dcaa"), (124, "#f7c98f")])
    box(d, 0, 124, W, H - 124, "#f7c98f")
    # Sun with a two-step halo.
    d.ellipse((42, 92, 70, 120), fill=rgb("#d8dfb4"))
    d.ellipse((46, 96, 66, 116), fill=rgb("#fbe6a8"))
    d.ellipse((49, 99, 63, 113), fill=rgb("#fff4c8"))
    cloud(d, 12, 84, [(6, 0, 14, 4), (0, 3, 30, 5)])
    cloud(d, 118, 96, [(10, 0, 10, 3), (4, 2, 22, 3), (0, 4, 34, 4)])
    cloud(d, 78, 62, [(5, 0, 12, 4), (0, 3, 24, 5)])
    cloud(d, 140, 34, [(7, 0, 16, 5), (0, 4, 32, 6)])
    cloud(d, 22, 24, [(6, 0, 10, 4), (0, 3, 22, 5)])
    return image


def skyline():
    image, d = layer()
    rng = random.Random(7)
    # Far headland.
    d.polygon([(0, 112), (18, 104), (34, 108), (52, 118), (66, 124), (0, 124)], fill=rgb("#7fb0ab"))
    d.polygon([(70, 124), (96, 108), (122, 100), (150, 106), (180, 98), (180, 124)], fill=rgb("#6a9f9f"))
    # Harbour town: small gabled houses with warm windows.
    walls = ["#f2e0bd", "#e8c39a", "#d9d2bd", "#efd3a8", "#c9d8c4"]
    roofs = [BRICK, "#c8663f", TEAL, "#3f6f8c", "#a8513f"]
    for row, (base, start, stop) in enumerate(((119, 74, 180), (125, 0, 52), (126, 96, 180))):
        x = start
        while x < stop - 6:
            w = rng.choice((8, 9, 10, 11))
            h = rng.choice((6, 7, 9)) if row < 2 else rng.choice((5, 6, 7))
            wall, roof = rng.choice(walls), rng.choice(roofs)
            box(d, x, base - h, w, h, wall)
            d.polygon([(x - 1, base - h), (x + w // 2, base - h - 4), (x + w, base - h)], fill=rgb(roof))
            for wx in range(x + 2, x + w - 2, 3):
                box(d, wx, base - h + 2, 1, 2, "#3b5c70")
            x += w + rng.choice((0, 1, 1, 2))
    # Lighthouse on its rock.
    d.polygon([(62, 126), (68, 118), (80, 116), (90, 126)], fill=rgb("#57706f"))
    d.polygon([(70, 117), (72, 90), (79, 90), (81, 117)], fill=rgb(CREAM))
    d.polygon([(77, 90), (79, 90), (81, 117), (78, 117)], fill=rgb("#d9cbb4"))
    for y, h in ((96, 5), (107, 5)):
        box(d, 71, y, 10, h, BRICK)
    box(d, 70, 88, 12, 2, INK)
    box(d, 72, 83, 8, 5, "#ffe58a")
    box(d, 75, 83, 2, 5, "#fff9da")
    d.polygon([(70, 83), (76, 77), (82, 83)], fill=rgb(BRICK))
    box(d, 76, 74, 1, 3, INK)
    return image


def boat(d, x, y, sail, hull):
    box(d, x + 8, y - 14, 1, 14, INK)
    d.polygon([(x + 9, y - 13), (x + 9, y - 2), (x + 17, y - 2)], fill=rgb(sail))
    d.polygon([(x + 7, y - 11), (x + 7, y - 2), (x + 2, y - 2)], fill=rgb("#e8d9bb"))
    d.polygon([(x, y), (x + 19, y), (x + 16, y + 4), (x + 3, y + 4)], fill=rgb(hull))
    box(d, x + 2, y + 1, 16, 1, CREAM)
    box(d, x + 3, y + 5, 13, 1, "#2c6f79")


def sea():
    image, d = layer()
    rng = random.Random(11)
    bands = ((124, 130, "#6fb7b4"), (130, 140, "#55a5a9"), (140, 154, "#3f919c"),
             (154, 172, "#2f7d8c"), (172, 184, "#276b7c"))
    for y0, y1, colour in bands:
        box(d, 0, y0, W, y1 - y0, colour)
    box(d, 0, 124, W, 1, "#cfe6cf")
    for y in range(127, 180, 3):
        for _ in range(9):
            x, w = rng.randrange(0, W - 8), rng.randrange(2, 8)
            box(d, x, y, w, 1, "#9fd3cb" if y < 146 else "#4ea3a8")
    # Sun path on the water.
    for i, y in enumerate(range(126, 176, 3)):
        w = 6 + (i * 2) % 11
        box(d, 56 - w // 2 + (i % 3) - 1, y, w, 1, "#ffe7a6" if y < 150 else "#d9d99b")
    boat(d, 8, 140, CREAM, BRICK)
    boat(d, 134, 134, GOLD, "#3f5f86")
    boat(d, 98, 146, CREAM, TEAL)
    return image


def cobbles(d, y0, y1, fill, line, light, rng, step_x=12, step_y=6):
    box(d, 0, y0, W, y1 - y0, fill)
    for row, y in enumerate(range(y0, y1, step_y)):
        box(d, 0, y, W, 1, line)
        for x in range(-(row % 2) * step_x // 2, W, step_x):
            box(d, x, y, 1, min(step_y, y1 - y), line)
            if rng.random() < 0.3:
                box(d, x + 2, y + 2, rng.randrange(3, 7), 1, light)


def lamp(d, x, base):
    box(d, x - 1, base - 3, 5, 3, INK)
    box(d, x, base - 30, 3, 28, "#3d3a46")
    box(d, x, base - 30, 1, 28, "#6a6675")
    box(d, x - 2, base - 37, 7, 7, INK)
    box(d, x - 1, base - 36, 5, 5, "#ffe58a")
    box(d, x, base - 35, 2, 2, "#fff9da")
    box(d, x - 1, base - 39, 5, 2, INK)


def crate(d, x, base, s=9):
    box(d, x, base - s, s, s, INK)
    box(d, x + 1, base - s + 1, s - 2, s - 2, "#c58b4e")
    d.line((x + 1, base - 2, x + s - 2, base - s + 1), fill=rgb("#8d5c30"))
    box(d, x + 1, base - s + 1, s - 2, 1, "#e2ae6c")


def barrel(d, x, base):
    box(d, x + 1, base - 11, 6, 11, "#8d5c30")
    box(d, x, base - 9, 8, 7, "#a9713d")
    for y in (base - 9, base - 3):
        box(d, x, y, 8, 1, INK)
    box(d, x + 2, base - 11, 4, 1, "#e2ae6c")


def ground():
    image, d = layer()
    rng = random.Random(23)
    # Sea wall.
    box(d, 0, 178, W, 2, "#f2dcb4")
    cobbles(d, 180, 192, "#b98f74", "#8f6a58", "#d3ab8c", rng, 16, 6)
    # Boardwalk under the back row.
    box(d, 0, 192, W, 20, "#c2935f")
    for y in range(192, 212, 5):
        box(d, 0, y, W, 1, "#94683f")
        for x in range((y * 7) % 26, W, 34):
            box(d, x, y, 1, 5, "#94683f")
            box(d, x + 2, y + 2, 1, 1, "#6f4a2c")
    box(d, 0, 212, W, 2, "#f2dcb4")
    box(d, 0, 214, W, 4, "#7d5a4c")
    # Market square under the front row.
    cobbles(d, 218, 278, "#d8b38c", "#bb9172", "#ebccA6".lower(), rng, 14, 7)
    box(d, 0, 278, W, 2, "#f6e4c2")
    box(d, 0, 280, W, 3, "#8f6a58")
    # Road where customers walk.
    cobbles(d, 283, 312, "#8d6d68", "#76595a", "#a5847a", rng, 10, 5)
    box(d, 0, 312, W, 2, "#f2dcb4")
    cobbles(d, 314, 320, "#b98f74", "#8f6a58", "#d3ab8c", rng, 12, 6)
    # Street furniture at the edges and between the rows.
    for x in (2, 175):
        lamp(d, x, 280)
    barrel(d, 9, 311)
    crate(d, 162, 311)
    crate(d, 170, 311, 7)
    crate(d, 164, 302, 7)
    # Bunting across the square.
    flags = (BRICK, GOLD, TEAL, CREAM)
    points = [(x, 214 + round(4 * (1 - ((x % 60) / 30 - 1) ** 2))) for x in range(W)]
    for x, y in points:
        box(d, x, y, 1, 1, INK)
    for i, x in enumerate(range(3, W - 3, 7)):
        y = points[x][1] + 1
        colour = flags[i % len(flags)]
        box(d, x - 2, y, 5, 1, colour)
        box(d, x - 1, y + 1, 3, 2, colour)
        box(d, x, y + 3, 1, 1, colour)
    return image


def main():
    meta = json.loads((ASSETS / "brightport.json").read_text())
    rects = {s["name"]: (s["x"], s["y"]) for s in meta["sprites"]}
    atlas = Image.open(ASSETS / "brightport.png").convert("RGBA")
    for name, paint in (("bg_sky", sky), ("bg_skyline", skyline),
                        ("bg_midground", sea), ("bg_ground", ground)):
        atlas.paste(paint(), rects[name])
    atlas.save(ASSETS / "brightport.png", optimize=True)
    print("repainted 4 layers in", ASSETS / "brightport.png")


if __name__ == "__main__":
    main()
