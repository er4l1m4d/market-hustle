/**
 * Nine-slice geometry and drawing for atlased pixel-UI panels.
 *
 * Corner sizes scale with the pixel grid (integer scale x inset), then clamp
 * so the destination is never overrun: edge/centre strips can collapse to
 * zero size on small boxes and are skipped instead of drawn.
 */

import type { Atlas } from '../../art/atlas';

export interface SliceInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface NineSliceRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export type NineSliceSpriteName =
  | 'panel_9slice'
  | 'modal_9slice'
  | 'toast_9slice'
  | 'bar_frame'
  | 'button_normal'
  | 'button_pressed'
  | 'button_disabled'
  | 'button_glow'
  | 'tab_bg_on'
  | 'tab_bg_off';

export const NINE_SLICE_INSETS: Record<NineSliceSpriteName, SliceInsets> = {
  panel_9slice: { top: 5, right: 5, bottom: 5, left: 5 },
  modal_9slice: { top: 6, right: 6, bottom: 6, left: 6 },
  toast_9slice: { top: 5, right: 5, bottom: 5, left: 5 },
  // 16x8 frame: 2px top border, 1px side/bottom borders, rounded transparent corners.
  bar_frame: { top: 2, right: 1, bottom: 1, left: 1 },
  button_normal: { top: 4, right: 5, bottom: 4, left: 5 },
  button_pressed: { top: 4, right: 5, bottom: 4, left: 5 },
  button_disabled: { top: 4, right: 5, bottom: 4, left: 5 },
  button_glow: { top: 4, right: 5, bottom: 4, left: 5 },
  tab_bg_on: { top: 5, right: 5, bottom: 5, left: 5 },
  tab_bg_off: { top: 5, right: 5, bottom: 5, left: 5 },
};

/**
 * Split `source` into row-major nine-slice pieces tiled across `dest`.
 * The emitted rects cover the destination exactly with no overlaps.
 */
export function computeNineSlice(
  source: { x: number; y: number; w: number; h: number },
  insets: SliceInsets,
  dest: { x: number; y: number; w: number; h: number },
  scale: number,
): NineSliceRect[] {
  const width = Math.max(0, dest.w);
  const height = Math.max(0, dest.h);

  const leftDest = Math.min(insets.left * scale, Math.floor(width / 2));
  const rightDest = Math.min(insets.right * scale, width - leftDest);
  const topDest = Math.min(insets.top * scale, Math.floor(height / 2));
  const bottomDest = Math.min(insets.bottom * scale, height - topDest);

  const middleDestW = width - leftDest - rightDest;
  const middleDestH = height - topDest - bottomDest;

  const middleSrcW = source.w - insets.left - insets.right;
  const middleSrcH = source.h - insets.top - insets.bottom;

  const columns = [
    { sx: source.x, sw: insets.left, dx: dest.x, dw: leftDest },
    { sx: source.x + insets.left, sw: middleSrcW, dx: dest.x + leftDest, dw: middleDestW },
    {
      sx: source.x + source.w - insets.right,
      sw: insets.right,
      dx: dest.x + width - rightDest,
      dw: rightDest,
    },
  ];

  const rows = [
    { sy: source.y, sh: insets.top, dy: dest.y, dh: topDest },
    { sy: source.y + insets.top, sh: middleSrcH, dy: dest.y + topDest, dh: middleDestH },
    {
      sy: source.y + source.h - insets.bottom,
      sh: insets.bottom,
      dy: dest.y + height - bottomDest,
      dh: bottomDest,
    },
  ];

  const rects: NineSliceRect[] = [];
  for (const row of rows) {
    for (const column of columns) {
      if (column.sw <= 0 || row.sh <= 0 || column.dw <= 0 || row.dh <= 0) continue;
      rects.push({
        sx: column.sx,
        sy: row.sy,
        sw: column.sw,
        sh: row.sh,
        dx: column.dx,
        dy: row.dy,
        dw: column.dw,
        dh: row.dh,
      });
    }
  }
  return rects;
}

/**
 * Draw `spriteName` as a nine-slice from the atlas's first frame.
 * Returns false without drawing when the sprite is missing.
 */
export function drawNineSlice(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  spriteName: keyof typeof NINE_SLICE_INSETS,
  dest: { x: number; y: number; w: number; h: number },
  scale: number,
): boolean {
  const sprite = atlas.sprites[spriteName];
  if (!sprite) return false;

  const rects = computeNineSlice(
    { x: sprite.x, y: sprite.y, w: sprite.w, h: sprite.h },
    NINE_SLICE_INSETS[spriteName],
    dest,
    scale,
  );

  ctx.imageSmoothingEnabled = false;
  for (const rect of rects) {
    ctx.drawImage(
      atlas.image,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      rect.dx,
      rect.dy,
      rect.dw,
      rect.dh,
    );
  }
  return true;
}
