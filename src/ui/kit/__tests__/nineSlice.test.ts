import { describe, expect, it } from 'vitest';
import {
  NINE_SLICE_INSETS,
  computeNineSlice,
  drawNineSlice,
  type NineSliceRect,
  type SliceInsets,
} from '../nineSlice';
import { RecordingContext, makeAtlas } from './helpers';
import type { Atlas } from '../../../art/atlas';

const PANEL_INSETS: SliceInsets = { top: 5, right: 5, bottom: 5, left: 5 };
const BUTTON_INSETS: SliceInsets = { top: 4, right: 5, bottom: 4, left: 5 };

function coversRect(rect: NineSliceRect, px: number, py: number): boolean {
  return px >= rect.dx && px < rect.dx + rect.dw && py >= rect.dy && py < rect.dy + rect.dh;
}

describe('NINE_SLICE_INSETS', () => {
  it('defines the canonical insets for every sprite', () => {
    expect(NINE_SLICE_INSETS.panel_9slice).toEqual(PANEL_INSETS);
    expect(NINE_SLICE_INSETS.modal_9slice).toEqual({ top: 6, right: 6, bottom: 6, left: 6 });
    expect(NINE_SLICE_INSETS.toast_9slice).toEqual(PANEL_INSETS);
    for (const name of [
      'button_normal',
      'button_pressed',
      'button_disabled',
      'button_glow',
    ] as const) {
      expect(NINE_SLICE_INSETS[name]).toEqual(BUTTON_INSETS);
    }
    expect(NINE_SLICE_INSETS.tab_bg_on).toEqual(PANEL_INSETS);
    expect(NINE_SLICE_INSETS.tab_bg_off).toEqual(PANEL_INSETS);
  });
});

describe('computeNineSlice', () => {
  it('splits a 24x24 panel into nine rects in row-major order at scale 3', () => {
    const rects = computeNineSlice(
      { x: 0, y: 0, w: 24, h: 24 },
      PANEL_INSETS,
      { x: 10, y: 20, w: 300, h: 180 },
      3,
    );

    expect(rects).toEqual([
      { sx: 0, sy: 0, sw: 5, sh: 5, dx: 10, dy: 20, dw: 15, dh: 15 },
      { sx: 5, sy: 0, sw: 14, sh: 5, dx: 25, dy: 20, dw: 270, dh: 15 },
      { sx: 19, sy: 0, sw: 5, sh: 5, dx: 295, dy: 20, dw: 15, dh: 15 },
      { sx: 0, sy: 5, sw: 5, sh: 14, dx: 10, dy: 35, dw: 15, dh: 150 },
      { sx: 5, sy: 5, sw: 14, sh: 14, dx: 25, dy: 35, dw: 270, dh: 150 },
      { sx: 19, sy: 5, sw: 5, sh: 14, dx: 295, dy: 35, dw: 15, dh: 150 },
      { sx: 0, sy: 19, sw: 5, sh: 5, dx: 10, dy: 185, dw: 15, dh: 15 },
      { sx: 5, sy: 19, sw: 14, sh: 5, dx: 25, dy: 185, dw: 270, dh: 15 },
      { sx: 19, sy: 19, sw: 5, sh: 5, dx: 295, dy: 185, dw: 15, dh: 15 },
    ]);

    expect(rects[0]).toEqual({ sx: 0, sy: 0, sw: 5, sh: 5, dx: 10, dy: 20, dw: 15, dh: 15 });
    expect(rects[1]).toEqual({ sx: 5, sy: 0, sw: 14, sh: 5, dx: 25, dy: 20, dw: 270, dh: 15 });
    expect(rects[8]).toEqual({ sx: 19, sy: 19, sw: 5, sh: 5, dx: 295, dy: 185, dw: 15, dh: 15 });
  });

  it('tiles the destination exactly with no gaps or overlaps', () => {
    const dest = { x: 10, y: 20, w: 300, h: 180 };
    const rects = computeNineSlice({ x: 0, y: 0, w: 24, h: 24 }, PANEL_INSETS, dest, 3);

    const area = rects.reduce((sum, rect) => sum + rect.dw * rect.dh, 0);
    expect(area).toBe(dest.w * dest.h);

    for (let y = dest.y; y < dest.y + dest.h; y += 7) {
      for (let x = dest.x; x < dest.x + dest.w; x += 11) {
        const px = x + 0.5;
        const py = y + 0.5;
        const hits = rects.filter((rect) => coversRect(rect, px, py)).length;
        expect(hits, `coverage at (${String(px)}, ${String(py)})`).toBe(1);
      }
    }
  });

  it('clamps corner sizes so a small destination stays within bounds', () => {
    const dest = { x: 0, y: 0, w: 20, h: 12 };
    const rects = computeNineSlice({ x: 0, y: 0, w: 24, h: 24 }, PANEL_INSETS, dest, 3);

    expect(rects.length).toBeGreaterThan(0);
    for (const rect of rects) {
      expect(rect.sw).toBeGreaterThan(0);
      expect(rect.sh).toBeGreaterThan(0);
      expect(rect.dw).toBeGreaterThan(0);
      expect(rect.dh).toBeGreaterThan(0);
      expect(rect.dx).toBeGreaterThanOrEqual(dest.x);
      expect(rect.dy).toBeGreaterThanOrEqual(dest.y);
      expect(rect.dx + rect.dw).toBeLessThanOrEqual(dest.x + dest.w);
      expect(rect.dy + rect.dh).toBeLessThanOrEqual(dest.y + dest.h);
    }

    const area = rects.reduce((sum, rect) => sum + rect.dw * rect.dh, 0);
    expect(area).toBe(dest.w * dest.h);
  });

  it('keeps all rows and columns aligned when width or height is odd', () => {
    const dest = { x: 0, y: 0, w: 21, h: 13 };
    const rects = computeNineSlice({ x: 0, y: 0, w: 24, h: 24 }, PANEL_INSETS, dest, 3);
    for (const rect of rects) {
      expect(rect.dw).toBeGreaterThan(0);
      expect(rect.dh).toBeGreaterThan(0);
      expect(rect.dx).toBeGreaterThanOrEqual(0);
      expect(rect.dy).toBeGreaterThanOrEqual(0);
      expect(rect.dx + rect.dw).toBeLessThanOrEqual(dest.w);
      expect(rect.dy + rect.dh).toBeLessThanOrEqual(dest.h);
    }
    const area = rects.reduce((sum, rect) => sum + rect.dw * rect.dh, 0);
    expect(area).toBe(dest.w * dest.h);
  });

  it('uses {4,5,4,5} button insets to produce a nine-patch at scale 2', () => {
    const rects = computeNineSlice(
      { x: 0, y: 0, w: 48, h: 16 },
      NINE_SLICE_INSETS.button_normal,
      { x: 0, y: 0, w: 200, h: 48 },
      2,
    );

    expect(rects).toHaveLength(9);
    expect(rects[0]).toEqual({ sx: 0, sy: 0, sw: 5, sh: 4, dx: 0, dy: 0, dw: 10, dh: 8 });
    expect(rects[1]).toEqual({ sx: 5, sy: 0, sw: 38, sh: 4, dx: 10, dy: 0, dw: 180, dh: 8 });
    expect(rects[4]).toEqual({ sx: 5, sy: 4, sw: 38, sh: 8, dx: 10, dy: 8, dw: 180, dh: 32 });
    expect(rects[8]).toEqual({ sx: 43, sy: 12, sw: 5, sh: 4, dx: 190, dy: 40, dw: 10, dh: 8 });
  });
});

describe('drawNineSlice', () => {
  it('draws nine atlas images with smoothing disabled and returns true', () => {
    const atlas: Atlas = makeAtlas(['panel_9slice', 'button_normal']);
    const ctx = new RecordingContext();
    const canvasCtx = ctx as unknown as CanvasRenderingContext2D;
    ctx.imageSmoothingEnabled = true;
    const dest = { x: 10, y: 20, w: 300, h: 180 };

    const result = drawNineSlice(canvasCtx, atlas, 'panel_9slice', dest, 3);

    expect(result).toBe(true);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(ctx.drawImageCalls).toHaveLength(9);

    const sprite = atlas.sprites['panel_9slice'];
    if (!sprite) throw new Error('panel_9slice fixture missing');
    const expected = computeNineSlice(
      { x: sprite.x, y: sprite.y, w: sprite.w, h: sprite.h },
      NINE_SLICE_INSETS.panel_9slice,
      dest,
      3,
    );
    expect(ctx.drawImageCalls).toEqual(
      expected.map((rect) => ({
        image: atlas.image,
        sx: rect.sx,
        sy: rect.sy,
        sw: rect.sw,
        sh: rect.sh,
        dx: rect.dx,
        dy: rect.dy,
        dw: rect.dw,
        dh: rect.dh,
      })),
    );
  });

  it('returns false and draws nothing when the sprite is missing', () => {
    const atlas = makeAtlas(['button_normal']);
    const ctx = new RecordingContext();
    const canvasCtx = ctx as unknown as CanvasRenderingContext2D;
    ctx.imageSmoothingEnabled = true;

    const result = drawNineSlice(
      canvasCtx,
      atlas,
      'panel_9slice',
      { x: 0, y: 0, w: 100, h: 60 },
      2,
    );

    expect(result).toBe(false);
    expect(ctx.drawImageCalls).toHaveLength(0);
  });
});
