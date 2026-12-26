/**
 * Scaled single-sprite drawing helper for kit canvases, sharing the atlas
 * frame layout (frames are horizontal columns starting at `sprite.x`).
 */

import type { Atlas } from '../../art/atlas';

/**
 * Draw frame `frame` of `name` from `atlas` at `(x, y)` scaled by `scale` on
 * both axes. Returns false without drawing when the sprite or frame is missing.
 */
export function drawScaledSprite(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  name: string,
  x: number,
  y: number,
  scale: number,
  frame = 0,
): boolean {
  const sprite = atlas.sprites[name];
  if (!sprite) return false;
  const index = Math.floor(frame);
  if (!Number.isFinite(index) || index < 0 || index >= Math.max(1, sprite.frames)) return false;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas.image,
    sprite.x + index * sprite.w,
    sprite.y,
    sprite.w,
    sprite.h,
    Math.round(x),
    Math.round(y),
    sprite.w * scale,
    sprite.h * scale,
  );
  return true;
}
