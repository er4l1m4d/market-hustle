#!/usr/bin/env python3
"""Verify the city-backdrop screenshots pixel-for-pixel against the art pack.

`e2e/backdrop.spec.ts` writes tests/screenshots/backdrop-<city>-<w>x<h>.png.
This script reimplements the backdrop layout (fitBackdrop/drawBackdrop) in
Python with only PIL and compares sampled canvas pixels to the composited
city-atlas background layers (bg_ground over bg_midground over bg_skyline over
bg_sky within one scene column). The capture is lossless PNG with smoothing
disabled, so every sample must match exactly.

Run: python scripts/verify_backdrop.py   (or npm run verify:backdrop)
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "public" / "art"
SHOTS = ROOT / "tests" / "screenshots"

STAGE_WIDTH = 180
STAGE_HEIGHT = 320
LAYERS = ("bg_sky", "bg_skyline", "bg_midground", "bg_ground")
OLD_PAPER = (255, 246, 230)
SAMPLE_YS = (20, 150, 300)
SAMPLE_COLUMN_X = 90
CENTER_HERO_POINT = (90, 170)
CENTER_GROUND_POINT = (90, 200)


def fit_backdrop(width: int, height: int) -> dict[str, int]:
    scale = 2 if width < 540 else 3
    tile_width = STAGE_WIDTH * scale
    tile_height = STAGE_HEIGHT * scale
    columns = max(1, math.ceil(width / tile_width))
    offset_x = -math.floor((columns * tile_width - width) / 2) or 0
    offset_y = height - tile_height
    center_column = min(
        max(math.floor((width / 2 - offset_x) / tile_width), 0), columns - 1
    )
    return {
        "scale": scale,
        "tile_width": tile_width,
        "tile_height": tile_height,
        "columns": columns,
        "offset_x": offset_x,
        "offset_y": offset_y,
        "center_column": center_column,
        "width": width,
        "height": height,
    }


def load_city(city: str) -> tuple[Image.Image, dict[str, dict]]:
    meta = json.loads((ART / f"{city}.json").read_text(encoding="utf-8"))
    image = Image.open(ART / meta["image"]).convert("RGBA")
    sprites = {sprite["name"]: sprite for sprite in meta["sprites"]}
    return image, sprites


def background_pixel(
    image: Image.Image, sprites: dict[str, dict], logical_x: int, logical_y: int
) -> tuple[int, int, int, int]:
    """Composite the four background layers at one logical scene pixel."""
    r = g = b = a = 0
    for name in LAYERS:
        sprite = sprites[name]
        sr, sg, sb, sa = image.getpixel((sprite["x"] + logical_x, sprite["y"] + logical_y))
        if sa == 0:
            continue
        if sa == 255 or a == 0:
            r, g, b, a = sr, sg, sb, sa
            continue
        src_a = sa / 255.0
        dst_a = a / 255.0
        out_a = src_a + dst_a * (1.0 - src_a)
        if out_a <= 0:
            r = g = b = a = 0
            continue
        r = round((sr * src_a + r * dst_a * (1.0 - src_a)) / out_a)
        g = round((sg * src_a + g * dst_a * (1.0 - src_a)) / out_a)
        b = round((sb * src_a + b * dst_a * (1.0 - src_a)) / out_a)
        a = round(out_a * 255)
    return (r, g, b, a)


def sprite_pixel(
    image: Image.Image, sprite: dict, logical_x: int, logical_y: int
) -> tuple[int, int, int, int]:
    lx = logical_x - sprite["dest_x"]
    ly = logical_y - sprite["dest_y"]
    if lx < 0 or ly < 0 or lx >= sprite["w"] or ly >= sprite["h"]:
        return (0, 0, 0, 0)
    return image.getpixel((sprite["x"] + lx, sprite["y"] + ly))


def to_canvas(layout: dict[str, int], column: int, logical_x: int, logical_y: int) -> tuple[int, int]:
    return (
        layout["offset_x"] + column * layout["tile_width"] + logical_x * layout["scale"],
        layout["offset_y"] + logical_y * layout["scale"],
    )


def visible_logical_y(layout: dict[str, int]) -> tuple[int, int]:
    scale = layout["scale"]
    low = max(0, math.ceil((0 - layout["offset_y"]) / scale))
    high = min(STAGE_HEIGHT - 1, math.floor((layout["height"] - 1 - layout["offset_y"]) / scale))
    return low, high


def parse_shot(name: str) -> tuple[str, int, int] | None:
    if not name.startswith("backdrop-") or not name.endswith(".png"):
        return None
    body = name[len("backdrop-") : -len(".png")]
    city, _, size = body.rpartition("-")
    if not city or "x" not in size:
        return None
    width_text, _, height_text = size.partition("x")
    if not width_text.isdigit() or not height_text.isdigit():
        return None
    return city, int(width_text), int(height_text)


def main() -> int:
    if not SHOTS.exists():
        print(f"Missing screenshots directory: {SHOTS}")
        return 1

    shots = [p for p in sorted(SHOTS.iterdir()) if parse_shot(p.name) is not None]
    if not shots:
        print("No backdrop-*.png screenshots found; run npx playwright test e2e/backdrop.spec.ts")
        return 1

    failures: list[str] = []
    samples_by_city: dict[str, list[tuple[int, int, int, int]]] = {}
    cities: dict[str, tuple[Image.Image, dict[str, dict]]] = {}

    for path in shots:
        parsed = parse_shot(path.name)
        if parsed is None:
            continue
        city, width, height = parsed
        if city not in cities:
            cities[city] = load_city(city)
        atlas, sprites = cities[city]
        shot = Image.open(path).convert("RGBA")
        print(f"\n== {path.name} ({shot.width}x{shot.height}) ==")
        if (shot.width, shot.height) != (width, height):
            failures.append(f"{path.name}: size {shot.size} does not match viewport {width}x{height}")
            continue

        layout = fit_backdrop(width, height)
        print(
            f"layout: scale={layout['scale']} tile={layout['tile_width']}x{layout['tile_height']} "
            f"columns={layout['columns']} offset=({layout['offset_x']},{layout['offset_y']}) "
            f"center={layout['center_column']}"
        )
        column = 0 if layout["center_column"] != 0 else 1
        col_x = layout["offset_x"] + column * layout["tile_width"]
        logical_x = max(SAMPLE_COLUMN_X, math.ceil((0 - col_x) / layout["scale"]) + 1)
        low_y, high_y = visible_logical_y(layout)
        if logical_x != SAMPLE_COLUMN_X:
            print(
                f"note: logical x {SAMPLE_COLUMN_X} is off-canvas in column {column}; "
                f"sampling x={logical_x}"
            )

        samples: list[tuple[int, int, int, int]] = []
        for target_y in SAMPLE_YS:
            logical_y = min(max(target_y, low_y), high_y)
            cx, cy = to_canvas(layout, column, logical_x, logical_y)
            if not (0 <= cx < width and 0 <= cy < height):
                failures.append(f"{path.name}: sample point ({cx},{cy}) is off-canvas")
                continue
            expected = background_pixel(atlas, sprites, logical_x, logical_y)
            actual = shot.getpixel((cx, cy))
            samples.append(actual)
            ok = tuple(actual) == expected
            print(
                f"  logical ({logical_x},{logical_y}) -> canvas ({cx},{cy}): "
                f"expected {expected} actual {actual} {'OK' if ok else 'MISMATCH'}"
            )
            if not ok:
                failures.append(f"{path.name}: pixel mismatch at ({cx},{cy})")
            if actual[3] != 255:
                failures.append(f"{path.name}: sample ({cx},{cy}) is not opaque: {actual}")
            if tuple(actual[:3]) == OLD_PAPER:
                failures.append(f"{path.name}: sample ({cx},{cy}) is the old paper colour")
        samples_by_city.setdefault(city, []).extend(samples)

        if (city, width, height) == ("brightport", 390, 844):
            for logical_x_hero, logical_y_hero, label in (
                (*CENTER_HERO_POINT, "hero"),
                (*CENTER_GROUND_POINT, "hero feet"),
            ):
                cx, cy = to_canvas(layout, layout["center_column"], logical_x_hero, logical_y_hero)
                actual = shot.getpixel((cx, cy))
                expected = background_pixel(atlas, sprites, logical_x_hero, logical_y_hero)
                if actual != expected:
                    print(
                        f"  center {label} ({logical_x_hero},{logical_y_hero}) -> ({cx},{cy}): "
                        f"differs from plain background {actual} vs {expected} OK"
                    )
                    continue
                hero = next(
                    (s for s in sprites.values() if s["name"] == "street_stand_locked"), None
                )
                hero_alpha = 0
                if hero is not None:
                    hero_alpha = sprite_pixel(
                        atlas,
                        {**hero, "dest_x": 58, "dest_y": 134},
                        logical_x_hero,
                        logical_y_hero,
                    )[3]
                if hero_alpha == 0:
                    print(
                        f"  center {label} ({logical_x_hero},{logical_y_hero}) -> ({cx},{cy}): "
                        "equals plain background but the hero sprite pixel is transparent; "
                        "skipping this point"
                    )
                else:
                    failures.append(
                        f"{path.name}: center dynamic {label} sample equals the plain background"
                    )

    if "brightport" in samples_by_city and "amberfield" in samples_by_city:
        if samples_by_city["brightport"] == samples_by_city["amberfield"]:
            failures.append("Brightport and Amberfield sample sets are identical")
        else:
            print("\nBrightport and Amberfield sample sets differ: OK")
    else:
        print("\nnote: both Brightport and Amberfield screenshots are needed for the city diff check")

    if failures:
        print("\nFAILURES:")
        for failure in failures:
            print(f"  - {failure}")
        return 1
    print("\nAll backdrop samples match the city atlas composite.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
