#!/usr/bin/env python3
"""Build the redrawn, animated sprites into the bundled atlases.

Reads the untouched pack atlases from public/art, adds new rows below them and
repoints the sprite entries in src/art/assets. Safe to run again. Run
paint_brightport.py afterwards, because this rewrites the Brightport atlas.

    python3 tools/art/build_sprites.py && python3 tools/art/paint_brightport.py
"""
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "public" / "art"
ASSETS = ROOT / "src" / "art" / "assets"
INK = (43, 28, 38, 255)
N = 8
FPS = 7


def c(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


class Pen:
    def __init__(self, w=64, h=64):
        self.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def box(self, x, y, w, h, col):
        if w > 0 and h > 0:
            self.d.rectangle((x, y, x + w - 1, y + h - 1), fill=c(col))

    def poly(self, pts, col):
        self.d.polygon(pts, fill=c(col))

    def oval(self, x, y, w, h, col):
        self.d.ellipse((x, y, x + w - 1, y + h - 1), fill=c(col))

    def line(self, pts, col, width=1):
        self.d.line(pts, fill=c(col), width=width)

    def art(self, x, y, rows, pal):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch in pal and 0 <= x + i < self.im.width and 0 <= y + j < self.im.height:
                    self.im.putpixel((x + i, y + j), c(pal[ch]))


def outline(im, colour=INK):
    src = im.load()
    out = im.copy()
    px = out.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] == 255:
                        px[x, y] = colour
                        break
    return out


def stack(*pens):
    base = Image.new("RGBA", pens[0].im.size, (0, 0, 0, 0))
    for p in pens:
        base.alpha_composite(outline(p.im))
    return base


def head(p, x, y, skin, shade, hair, hair_hi, blink=False):
    p.art(x, y, [
        "...HHHHHH...",
        ".HHhhHHHHHH.",
        "HHhhHHHHHHHH",
        "HHHSSSSSSHHH",
        "HHSSSSSSSSHH",
        "HSSESSSSESSH",
        ".SSESSSSESS.",
        ".SrSSSSSSrS.",
        ".dSSSmmSSSd.",
        "..dSSSSSSd..",
        "....dddd....",
    ], {"H": hair, "h": hair_hi, "S": skin, "d": shade,
        "E": shade if blink else "#2b1c26", "r": "#e8806e", "m": "#8e3b46"})


def awning(p, x, y, w, f, a, b, stripe=8):
    for i in range(0, w, stripe):
        col = a if (i // stripe) % 2 == 0 else b
        sw = min(stripe, w - i)
        p.box(x + i, y, sw, 7, col)
        drop = 1 if (f // 2 + i // stripe) % 2 == 0 else 0
        p.box(x + i + 1, y + 7, sw - 2, 2 + drop, col)
        p.box(x + i + 2, y + 9 + drop, sw - 4, 1, col)
    p.box(x, y, w, 1, "#ffffff")


def smoke(p, x, y, f):
    for k in range(3):
        t = ((f + k * N / 3) % N) / N
        r = 1 + round(2 * t)
        cx, cy = x + round(3 * math.sin(t * 6)), round(y - (y - 3) * t)
        p.oval(cx - r, cy - r, 2 * r + 1, 2 * r + 1, "#f4efe6")


# Buildings, all 64x64 and eight frames.

def stall(f):
    back = Pen()
    back.box(9, 20, 2, 28, "#7a4a2e"); back.box(53, 20, 2, 28, "#7a4a2e")
    back.box(11, 28, 42, 18, "#5a3a44")
    for sx in (13, 20, 45):
        back.box(sx, 31, 5, 7, "#8a5a50"); back.box(sx, 31, 5, 2, "#c98a5a")
    v = Pen()
    bob = (0, 0, 1, 1, 0, 0, 1, 1)[f]
    v.box(24, 40 + bob, 16, 10, "#e8633f"); v.box(28, 40 + bob, 8, 10, "#fff3da")
    head(v, 26, 29 + bob, "#c98058", "#a05e44", "#2e2030", "#54384c", blink=f == 5)
    arm = (0, -2, -4, -5, -4, -2, 0, 0)[f]
    v.box(40, 41 + bob + arm, 4, 6, "#e8633f"); v.box(40, 38 + bob + arm, 4, 3, "#c98058")
    front = Pen()
    front.box(7, 45, 50, 12, "#c4793f")
    front.box(7, 45, 50, 3, "#f0b873"); front.box(7, 55, 50, 2, "#8d4f2c")
    for x in (19, 32, 45):
        front.box(x, 48, 1, 7, "#8d4f2c"); front.box(x + 1, 48, 1, 7, "#e0975a")
    for x, col, hi in ((10, "#e8483f", "#ffb0a0"), (15, "#f29b2e", "#ffd98a"), (12, "#e8483f", "#ffb0a0"),
                       (44, "#6fb544", "#c4ec8a"), (50, "#f2c53c", "#fff0a0"), (47, "#6fb544", "#c4ec8a")):
        y = 38 if x in (12, 47) else 41
        front.oval(x, y, 5, 5, col); front.box(x + 1, y + 1, 1, 1, hi)
    front.oval(25, 48, 14, 9, "#fff3da"); front.oval(29, 49, 6, 6, "#f2b63c"); front.box(31, 50, 2, 4, "#b97a0c")
    for wx in (8, 44):
        front.oval(wx, 51, 13, 13, "#6b3f34"); front.oval(wx + 2, 53, 9, 9, "#b9825a")
        a = f * math.pi / 16
        for k in range(4):
            front.line((wx + 6, 57, wx + 6 + round(4 * math.cos(a + k * math.pi / 2)),
                        57 + round(4 * math.sin(a + k * math.pi / 2))), "#6b3f34")
        front.box(wx + 5, 56, 3, 3, "#f2b63c")
    top = Pen()
    top.poly([(8, 12), (55, 12), (59, 19), (4, 19)], "#ef5b4c")
    for x in range(8, 56, 12):
        top.poly([(x + 6, 12), (x + 11, 12), (x + 11, 19), (x + 5, 19)], "#fff3da")
    awning(top, 4, 19, 56, f, "#ef5b4c", "#fff3da")
    top.box(30, 6, 1, 6, "#7a4a2e")
    wave = (0, 1, 1, 0, 0, -1, -1, 0)[f]
    top.poly([(31, 5), (41, 6 + wave), (31, 10)], "#f2b63c")
    return stack(back, v, front, top)


def shop(f):
    base = Pen()
    base.box(8, 14, 48, 48, "#4f8fb0")
    for y in range(17, 60, 4):
        base.box(8, y, 48, 1, "#3f7494")
    base.box(8, 14, 3, 48, "#6fb0c8"); base.box(8, 59, 48, 3, "#6b4a52")
    base.poly([(5, 15), (12, 6), (52, 6), (59, 15)], "#34526e")
    base.box(5, 13, 55, 3, "#fff3da")
    for x in range(14, 50, 7):
        base.box(x, 8, 3, 1, "#5d86a4"); base.box(x + 3, 11, 3, 1, "#5d86a4")
    base.oval(26, 1, 13, 13, "#fff3da")
    base.art(29, 3, ["..A..", ".A.A.", "..A..", "AAAAA", "..A..", "A.A.A", ".AAA."], {"A": "#34526e"})
    w = Pen()
    for x in (12, 40):
        w.box(x, 19, 12, 13, "#fff3da"); w.box(x + 2, 21, 8, 9, "#ffd873" if x == 40 else "#2f4a68")
        w.box(x, 31, 12, 3, "#c4793f")
        for k in range(x + 1, x + 11, 3):
            w.box(k, 29, 2, 2, "#e8633f"); w.box(k + 1, 28, 1, 1, "#6fb544")
    tail = (0, 1, 2, 2, 1, 0, -1, -1)[f]
    w.art(14, 22, ["o...o", "ooooo", "oEoEo", "ooooo", ".ooo."], {"o": "#f29b2e", "E": "#2b1c26" if f != 4 else "#c96f1c"})
    w.box(19, 27, 2, 2, "#f29b2e"); w.box(21, 26 - tail, 1, 2, "#f29b2e")
    w.box(11, 41, 27, 16, "#2f4a68")
    for y in (46, 52):
        w.box(11, y, 27, 1, "#c4793f")
        for i, x in enumerate(range(13, 36, 4)):
            col = ("#e8483f", "#f2c53c", "#6fb544", "#fff3da")[(i + y) % 4]
            w.box(x, y - 4, 2, 4, col); w.box(x, y - 5, 1, 1, col)
    for k in range(6):
        x = 11 + f * 5 - 6 + k
        if 11 <= x < 38:
            w.box(x, 47 - k, 1, 2, "#bfe4ee")
    w.box(11, 56, 27, 3, "#c4793f"); w.box(11, 56, 27, 1, "#f0b873")
    w.box(42, 40, 12, 22, "#c4793f"); w.box(44, 42, 8, 9, "#ffd873"); w.box(50, 52, 2, 2, "#f2b63c")
    w.box(43, 54, 10, 1, "#8d4f2c")
    w.box(44, 45, 8, 4, "#e8483f" if f < 4 else "#fff3da"); w.box(45, 46, 6, 1, "#fff3da" if f < 4 else "#e8483f")
    top = Pen()
    awning(top, 9, 34, 31, f, "#f2b63c", "#fff3da", 6)
    top.box(54, 38, 6, 1, "#2b1c26"); top.box(56, 39, 5, 7, "#ffe58a" if f % 3 else "#fff6c4"); top.box(56, 38, 5, 2, "#34526e")
    return stack(base, w, top)


def bakery(f):
    s = Pen()
    smoke(s, 50, 13, f)
    base = Pen()
    base.box(46, 12, 9, 14, "#a84e3c"); base.box(45, 11, 11, 3, "#d9785c")
    base.box(6, 30, 52, 32, "#f3d9a8"); base.box(6, 30, 4, 32, "#d9b47e"); base.box(6, 58, 52, 4, "#a86f55")
    base.oval(3, 10, 58, 40, "#d8573f")
    px = base.im.load()
    for y in range(31, 50):
        for x in range(64):
            px[x, y] = (0, 0, 0, 0) if x < 6 or x >= 58 else c("#d9b47e" if x < 10 else "#f3d9a8")
    base.box(3, 28, 58, 4, "#a93c33")
    for row, y in enumerate((15, 20, 25)):
        for x in range(9 + row % 2 * 3, 55, 6):
            if px[x, y][3] and px[x + 2, y][3]:
                base.box(x, y, 3, 1, "#f2866a")
    base.oval(25, 14, 14, 14, "#fff3da"); base.oval(27, 16, 10, 10, "#3f6f8c")
    base.box(31, 16, 2, 10, "#fff3da"); base.box(27, 20, 10, 2, "#fff3da")
    d = Pen()
    d.box(10, 42, 18, 18, "#8e4438"); d.oval(10, 36, 18, 14, "#8e4438")
    d.box(13, 46, 12, 11, "#2b1c26"); d.oval(13, 41, 12, 10, "#2b1c26")
    fl = (0, 2, 1, 3, 0, 2, 3, 1)[f]
    d.poly([(14, 56), (16, 50 - fl), (18, 53), (20, 47 + fl), (22, 53), (23, 51 - fl // 2), (24, 56)], "#f2762e")
    d.poly([(16, 56), (19, 51 + fl // 2), (22, 56)], "#ffd45a")
    d.box(31, 36, 25, 22, "#5a3a44")
    bob = (0, 0, 0, 1, 1, 1, 0, 0)[f]
    d.box(38, 49 + bob, 12, 4, "#fff8ec")
    head(d, 38, 39 + bob, "#e9b08a", "#c4845f", "#8a4b2e", "#b8703f", blink=f == 2)
    d.box(40, 36 + bob, 8, 4, "#fff8ec"); d.oval(39, 34 + bob, 10, 5, "#fff8ec")
    d.box(30, 52, 27, 4, "#c4793f"); d.box(30, 52, 27, 1, "#f0b873"); d.box(30, 56, 27, 4, "#8d4f2c")
    for x in (32, 49):
        d.oval(x, 48, 8, 5, "#d98a3d"); d.box(x + 2, 49, 1, 2, "#ffd08a"); d.box(x + 5, 49, 1, 2, "#ffd08a")
    top = Pen()
    awning(top, 29, 27, 30, f, "#3f8f83", "#fff3da", 6)
    return stack(s, base, d, top)


def gear(p, cx, cy, r, turn, col):
    for k in range(8):
        a = k * math.pi / 4 + turn
        p.box(cx + round((r + 1) * math.cos(a)) - 1, cy + round((r + 1) * math.sin(a)) - 1, 3, 3, col)
    p.oval(cx - r, cy - r, 2 * r + 1, 2 * r + 1, col)
    p.oval(cx - 2, cy - 2, 5, 5, "#2b1c26")


def workshop(f):
    s = Pen()
    smoke(s, 51, 12, f)
    base = Pen()
    base.box(47, 12, 8, 18, "#8e4438"); base.box(46, 11, 10, 3, "#b96a52")
    for x in (5, 23):
        base.poly([(x, 28), (x, 14), (x + 18, 28)], "#4f6f84")
        base.box(x + 2, 19, 3, 8, "#ffd873")
    base.box(5, 27, 54, 35, "#b5654a")
    for row, y in enumerate(range(30, 60, 4)):
        base.box(5, y, 54, 1, "#97503c")
        for x in range(5 + row % 2 * 4, 57, 9):
            base.box(x, y - 3, 1, 3, "#97503c")
    base.box(5, 27, 54, 2, "#d98a6a"); base.box(5, 59, 54, 3, "#5f3a3a")
    d = Pen()
    d.box(9, 34, 30, 26, "#3f2a36")
    hit = (0, 0, 1, 2, 0, 0, 1, 2)[f]
    d.box(15, 47, 12, 9, "#3f8f83"); d.box(18, 47, 6, 9, "#fff3da")
    head(d, 14, 37, "#8d5540", "#6c3d30", "#1f1822", "#43323f", blink=f == 6)
    d.box(14, 36, 12, 3, "#f2b63c"); d.box(17, 34, 6, 3, "#f2b63c")
    ay = (38, 41, 46, 50)[hit + (1 if f % 4 == 3 else 0)]
    d.box(27, ay + 3, 3, 7, "#3f8f83"); d.box(28, ay, 2, 5, "#8d4f2c"); d.box(26, ay - 2, 7, 3, "#c9d2dc")
    d.box(25, 53, 13, 3, "#8a94a6"); d.box(29, 56, 5, 4, "#5c6478")
    d.box(9, 34, 30, 2, "#6b3f34")
    if hit == 2:
        for sx, sy in ((35, 50), (37, 47), (24, 50), (36, 53)):
            d.box(sx, sy, 1, 1, "#ffd45a")
    g = Pen()
    gear(g, 49, 42, 6, f * math.pi / 16, "#f2b63c")
    gear(g, 45, 54, 3, -f * math.pi / 8, "#c9d2dc")
    return stack(s, base, d, g)


def warehouse(f):
    base = Pen()
    base.oval(4, 8, 56, 34, "#5d86a4")
    base.box(4, 25, 56, 37, "#d9a066")
    for x in range(10, 58, 8):
        base.line((x, 12 + abs(x - 32) // 4, x, 24), "#48708c")
    base.box(4, 24, 56, 4, "#34526e"); base.box(4, 59, 56, 3, "#6b4a52")
    for x in range(7, 58, 6):
        base.box(x, 29, 1, 30, "#b98350")
    base.box(22, 14, 20, 7, "#fff3da"); base.box(26, 16, 12, 3, "#c4793f"); base.box(31, 16, 2, 3, "#fff3da")
    d = Pen()
    d.box(9, 34, 32, 26, "#3f2a36")
    for y in range(34, 41, 2):
        d.box(9, y, 32, 1, "#8a94a6")
    d.box(9, 52, 32, 3, "#8a94a6")
    for x in range(10, 40, 4):
        d.box(x + f % 4 // 2, 55, 2, 2, "#5c6478")
    off = f * 4
    for k in range(2):
        x = 9 + (off + k * 16) % 32
        w = min(10, 41 - x)
        d.box(x, 43, w, 9, "#c58b4e"); d.box(x, 43, w, 2, "#e2ae6c"); d.box(x + w // 2, 43, 1, 9, "#8d5c30")
    p = Pen()
    bob = f % 4 // 2
    p.box(46, 46 + bob, 10, 13 - bob, "#f2b63c"); p.box(48, 46 + bob, 2, 13 - bob, "#c9871f")
    head(p, 45, 35 + bob, "#f0bd96", "#cf9270", "#8a4b2e", "#b8703f", blink=f == 3)
    p.box(45, 34 + bob, 12, 3, "#e8633f"); p.box(48, 32 + bob, 6, 3, "#e8633f")
    lamp = Pen()
    lamp.box(22, 29, 6, 4, "#e8483f" if f % 4 < 2 else "#ffb0a0")
    return stack(base, d, p, lamp)


def hq_tower(f):
    base = Pen()
    base.box(31, 1, 2, 9, "#8a94a6")
    base.box(16, 9, 32, 46, "#2f6f7c")
    base.box(16, 9, 4, 46, "#4f98a0"); base.box(44, 9, 4, 46, "#245661")
    base.box(13, 8, 38, 4, "#fff3da"); base.box(20, 5, 24, 4, "#34526e")
    lit = 0
    for row, y in enumerate(range(15, 43, 7)):
        for col, x in enumerate((22, 29, 36)):
            on = (row * 3 + col * 2 + f) % 8 < 4
            base.box(x, y, 5, 5, "#ffd873" if on else "#1f4650")
            base.box(x, y, 5, 1, "#fff6c4" if on else "#2f6f7c")
            lit += on
    wings = Pen()
    for x in (4, 46):
        wings.box(x, 32, 14, 30, "#e8c39a"); wings.box(x - 1, 30, 16, 3, "#34526e")
        for y in (36, 45):
            wings.box(x + 3, y, 3, 5, "#2f4a68"); wings.box(x + 8, y, 3, 5, "#2f4a68")
        wings.box(x, 59, 14, 3, "#a86f55")
    door = Pen()
    door.box(19, 45, 26, 17, "#fff3da"); door.box(22, 48, 20, 14, "#2f4a68")
    door.box(17, 43, 30, 4, "#d8573f")
    shift = f % 4
    door.box(24 + shift * 5, 48, 1, 14, "#bfe4ee")
    head(door, 26, 50, "#c98058", "#a05e44", "#2e2030", "#54384c", blink=f == 4)
    top = Pen()
    top.box(30, 0, 4, 3, "#e8483f" if f % 4 < 2 else "#ffb0a0")
    wave = (0, 1, 1, 0, 0, -1, -1, 0)[f]
    top.box(40, 0, 1, 8, "#8a94a6"); top.poly([(41, 0), (51, 1 + wave), (41, 5)], "#f2b63c")
    return stack(base, wings, door, top)


def site(f):
    p = Pen()
    for x in (10, 30, 50):
        p.box(x, 22, 3, 40, "#c4793f")
    for y in (32, 46):
        p.box(8, y, 47, 3, "#f0b873")
    p.line((12, 46, 30, 34), "#8d4f2c", 2); p.line((33, 46, 50, 34), "#8d4f2c", 2)
    p.box(4, 58, 56, 4, "#a86f55")
    p.box(12, 52, 12, 6, "#d8573f"); p.box(18, 48, 10, 4, "#d8573f"); p.box(13, 55, 11, 1, "#f2866a")
    p.box(52, 6, 3, 52, "#f2b63c"); p.box(22, 6, 34, 3, "#f2b63c")
    sway = (0, 1, 2, 1, 0, -1, -2, -1)[f]
    p.line((26, 9, 26 + sway, 20), "#2b1c26")
    p.box(21 + sway, 20, 11, 9, "#c58b4e"); p.box(21 + sway, 20, 11, 2, "#e2ae6c"); p.box(26 + sway, 20, 1, 9, "#8d5c30")
    s = Pen()
    s.box(20, 34, 25, 15, "#fff3da"); s.box(22, 36, 21, 11, "#34526e")
    s.art(29, 37, [".GGGG.", "GG..GG", "....GG", "..GGG.", "..GG..", "......", "..GG.."], {"G": "#ffd45a"})
    return stack(p, s)


def walker(f, skin, shade, hair, hair_hi, shirt, shirt_d, legs, bag):
    """18x28, four-frame walk. Frame 1 has the legs together and doubles as the stand."""
    p = Pen(18, 28)
    up = 1 if f % 2 else 0
    y = 1 - up
    spread = (3, 0, -3, 0)[f]
    for side, col in ((-1, "#3a2b3f"), (1, legs)):
        s = spread * side
        lift = 1 if (f == 1 and side == -1) or (f == 3 and side == 1) else 0
        p.box(7 + s // 2, 20 - up, 3, 3 + up, col)
        p.box(7 + s, 23 - lift, 3, 3, col)
        p.box(7 + s, 25 - lift, 5, 2, "#2b1c26")
    p.box(5, 12 + y, 8, 8, shirt); p.box(5, 12 + y, 2, 8, shirt_d)
    swing = (-2, 0, 2, 0)[f]
    p.box(8 + swing, 13 + y, 3, 5, shirt_d); p.box(8 + swing, 18 + y, 3, 2, skin)
    if bag:
        p.box(12 + swing // 2, 17 + y, 5, 5, bag); p.box(13 + swing // 2, 16 + y, 3, 1, "#2b1c26")
    head(p, 3, y, skin, shade, hair, hair_hi)
    return outline(p.im)


BUILDINGS = {
    "street_stand": stall,
    "corner_shop": shop,
    "bakery": bakery,
    "workshop": workshop,
    "warehouse": warehouse,
    "hq_tower": hq_tower,
}
LOOKS = {
    "a": ("#c98058", "#a05e44", "#2e2030", "#54384c", "#e8633f", "#b8452c", "#34526e", "#f2b63c"),
    "b": ("#f0bd96", "#cf9270", "#8a4b2e", "#b8703f", "#3f8f83", "#2c6a66", "#6b4a52", None),
    "c": ("#8d5540", "#6c3d30", "#1f1822", "#43323f", "#7d5bb5", "#5b3f8c", "#3a2b3f", "#e8483f"),
}


def flash_of(im):
    """The building lit up for the moment it is bought."""
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = tuple(round(v + (255 - v) * 0.6) for v in (r, g, b)) + (a,)
    return out


def extend(atlas_name, strips):
    """Append each strip as a new row and repoint (or add) its sprite entry."""
    meta = json.loads((BASE / f"{atlas_name}.json").read_text())
    base = Image.open(BASE / f"{atlas_name}.png").convert("RGBA")
    width = max([base.width] + [w * len(frames) for _, frames, w, _ in strips])
    height = base.height + sum(h + 2 for _, _, _, h in strips)
    atlas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    atlas.paste(base, (0, 0))
    entries = {s["name"]: s for s in meta["sprites"]}
    y = base.height + 2
    for name, frames, w, h in strips:
        for i, frame in enumerate(frames):
            atlas.paste(frame, (i * w, y))
        entry = entries.get(name)
        if entry is None:
            entry = {"name": name}
            meta["sprites"].append(entry)
        entry.update(x=0, y=y, w=w, h=h, frames=len(frames), fps=FPS if len(frames) > 1 else 0)
        y += h + 2
    meta["size"] = [atlas.width, atlas.height]
    atlas = atlas.crop((0, 0, width, height))
    atlas.save(ASSETS / f"{atlas_name}.png", optimize=True)
    (ASSETS / f"{atlas_name}.json").write_text(json.dumps(meta, indent=1) + "\n")


def fix_font_zero():
    """Redraw the pack's slashed-box 0 as a clean ring so balances read clearly."""
    meta = json.loads((ASSETS / "common.json").read_text())
    entry = next((s for s in meta["sprites"] if s["name"] == "font_0"), None)
    if entry is None:
        return
    img = Image.open(ASSETS / "common.png").convert("RGBA")
    ink = (255, 242, 216, 255)
    rows = (".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###.")
    for y, row in enumerate(rows):
        for x, cell in enumerate(row):
            img.putpixel((entry["x"] + x, entry["y"] + y), ink if cell == "#" else (0, 0, 0, 0))
    img.save(ASSETS / "common.png", optimize=True)


def main():
    brightport = []
    for name, draw in BUILDINGS.items():
        frames = [draw(f) for f in range(N)]
        brightport.append((f"{name}_idle", frames, 64, 64))
        brightport.append((f"{name}_flash", [flash_of(frames[0])], 64, 64))
    brightport.append(("plot_site", [site(f) for f in range(N)], 64, 64))
    extend("brightport", brightport)

    common = []
    for look, args in LOOKS.items():
        frames = [walker(f, *args) for f in range(4)]
        common.append((f"cust_{look}_walk", frames, 18, 28))
        common.append((f"cust_{look}_stand", [frames[1]], 18, 28))
    extend("common", common)
    fix_font_zero()
    print("built sprites into", ASSETS)


if __name__ == "__main__":
    main()
