/**
 * Sprite-backed progress/timer/pips/cap meter: a non-interactive progressbar
 * whose fill is drawn on a `SpriteSurface` over an opaque tone backing.
 */

import type { ReactElement } from 'react';
import type { Atlas } from '../../art/atlas';
import { SpriteSurface, pixelScaleFor } from './SpriteSurface';
import { useAtlas } from './atlas';
import { drawNineSlice } from './nineSlice';

export type SpriteBarKind = 'progress' | 'timer' | 'pips' | 'cap';
export type SpriteBarTone = 'green' | 'blue' | 'ember';

export interface SpriteBarProps {
  kind?: SpriteBarKind;
  value: number;
  max: number;
  label: string;
  tone?: SpriteBarTone;
  className?: string;
}

const SIZE_CLASSES: Record<SpriteBarKind, string> = {
  progress: 'h-4 w-full',
  cap: 'aspect-[5/1] w-full',
  pips: 'aspect-[7/2] w-28',
  timer: 'h-10 w-10',
};

const TONE_FILL: Record<SpriteBarTone, string> = {
  green: '#4a9444',
  blue: '#4267b8',
  ember: '#e65c2e',
};

const DARK_BACKING = '#342c54';

function drawFrameScaled(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  name: string,
  ratio: number,
  width: number,
  height: number,
): void {
  const sprite = atlas.sprites[name];
  if (!sprite) return;
  const frames = Math.max(1, sprite.frames);
  const frame = Math.min(frames - 1, Math.max(0, Math.floor(ratio * frames)));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas.image,
    sprite.x + frame * sprite.w,
    sprite.y,
    sprite.w,
    sprite.h,
    0,
    0,
    width,
    height,
  );
}

function drawBar(
  ctx: CanvasRenderingContext2D,
  atlas: Atlas,
  kind: SpriteBarKind,
  tone: SpriteBarTone,
  ratio: number,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0) return;

  if (kind === 'progress') {
    const scale = pixelScaleFor(width);
    drawNineSlice(ctx, atlas, 'bar_frame', { x: 0, y: 0, w: width, h: height }, scale);
    if (ratio <= 0) return;
    const fill = atlas.sprites[`bar_fill_${tone}`];
    if (!fill) return;
    const inset = 2 * scale;
    const innerWidth = Math.max(0, width - inset * 2);
    const innerHeight = Math.max(0, height - inset * 2);
    const fillWidth = Math.min(innerWidth, Math.floor((innerWidth * ratio) / scale) * scale);
    if (fillWidth <= 0 || innerHeight <= 0) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlas.image, fill.x, fill.y, fill.w, fill.h, inset, inset, fillWidth, innerHeight);
    return;
  }

  const spriteName = kind === 'timer' ? 'timer_ring' : kind === 'pips' ? 'wait_pips' : 'cap_meter';
  drawFrameScaled(ctx, atlas, spriteName, ratio, width, height);
  if (kind === 'cap' && ratio >= 1) {
    drawFrameScaled(ctx, atlas, 'cap_full_pulse', 0, width, height);
  }
}

export function SpriteBar({
  kind = 'progress',
  value,
  max,
  label,
  tone = 'green',
  className,
}: SpriteBarProps): ReactElement {
  const atlas = useAtlas('common');
  const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
  const clampedValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : 0;
  const ratio = safeMax > 0 ? clampedValue / safeMax : 0;
  const classes = `sprite-bar relative isolate overflow-hidden ${SIZE_CLASSES[kind]}${className !== undefined ? ` ${className}` : ''}`;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={clampedValue}
      data-kind={kind}
      data-tone={tone}
      className={classes}
      style={{ backgroundColor: kind === 'progress' ? TONE_FILL[tone] : DARK_BACKING }}
    >
      <SpriteSurface
        draw={(ctx, size) => {
          if (!atlas) return;
          drawBar(ctx, atlas, kind, tone, ratio, size.width, size.height);
        }}
      />
    </div>
  );
}
