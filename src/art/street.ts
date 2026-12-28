/**
 * Street layout for the living city: every business has its own plot, so buying
 * one visibly adds a building to the street. Pure drawing helpers; the caller
 * owns the canvas and the clock.
 */
import type { Atlas } from './atlas';
import { drawSprite, STAGE_WIDTH, type StageContext } from './cityStage';

/** Plot per business tier: the starter sits front and centre, HQ behind it. */
export const PLOTS = [
  { x: 58, y: 214 },
  { x: -1, y: 214 },
  { x: 117, y: 214 },
  { x: -1, y: 148 },
  { x: 117, y: 148 },
  { x: 58, y: 148 },
] as const;

/** Top edge of a customer standing on the road in front of the front row. */
export const STREET_FLOOR_Y = 286;

/** Customers queue either side of the centre, clear of the tap hint. */
export const STREET_SLOTS_X = { person: [28, 136, 8], van: [20, 132, 0] };

/** Smallest art height that keeps both rows and the road on screen. */
export const MIN_VIEW_HEIGHT = 188;

export type PlotState = 'open' | 'next' | 'empty';

/** The starter is always open; the first unowned tier above the best one is next. */
export function plotStates(levels: readonly number[]): PlotState[] {
  let best = 0;
  levels.forEach((level, tier) => {
    if (level > 0) best = tier;
  });
  return PLOTS.map((_, tier) => {
    if (tier === 0 || (levels[tier] ?? 0) > 0) return 'open';
    return tier === best + 1 ? 'next' : 'empty';
  });
}

function rect(ctx: StageContext, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/** A staked-out lot with a little "coming soon" sign. */
function drawEmptyPlot(ctx: StageContext, x: number, y: number): void {
  const base = y + 62;
  for (let dx = 10; dx < 54; dx += 8) {
    rect(ctx, x + dx, base, 4, 1, '#f7efe1');
    rect(ctx, x + dx, base - 8, 4, 1, '#f7efe1');
  }
  for (const dx of [8, 54]) {
    rect(ctx, x + dx, base - 12, 2, 13, '#2a211c');
    rect(ctx, x + dx, base - 12, 2, 2, '#f2b63c');
  }
  rect(ctx, x + 31, base - 14, 2, 14, '#6f4a2c');
  rect(ctx, x + 23, base - 24, 18, 12, '#2a211c');
  rect(ctx, x + 24, base - 23, 16, 10, '#f7efe1');
  // A coin: something worth saving up for.
  rect(ctx, x + 30, base - 22, 4, 8, '#b97a0c');
  rect(ctx, x + 28, base - 20, 8, 4, '#b97a0c');
  rect(ctx, x + 29, base - 21, 6, 6, '#f2b63c');
  rect(ctx, x + 31, base - 20, 1, 4, '#fff4c8');
}

export function drawStreet(
  ctx: StageContext,
  city: Atlas,
  businessIds: readonly string[],
  levels: readonly number[],
  opts: { elapsedMs: number; still: boolean; flashTier: number },
): void {
  const states = plotStates(levels);
  // Back row first so the front row overlaps it.
  for (const tier of [3, 4, 5, 0, 1, 2]) {
    const plot = PLOTS[tier];
    const id = businessIds[tier];
    if (!plot || !id) continue;
    if (states[tier] === 'empty') {
      // Unowned ground stays quiet so the plots you have built read first.
      ctx.save?.();
      ctx.globalAlpha = 0.5;
      drawEmptyPlot(ctx, plot.x, plot.y);
      ctx.restore?.();
    } else if (states[tier] === 'next') {
      ctx.save?.();
      ctx.globalAlpha = 0.72;
      drawSprite(ctx, city, `${id}_locked`, plot.x, plot.y);
      ctx.restore?.();
    } else if (tier === opts.flashTier && !opts.still) {
      drawSprite(ctx, city, `${id}_flash`, plot.x, plot.y);
    } else {
      const sprite = city.sprites[`${id}_idle`];
      // Offset by tier so the buildings do not bob in step.
      const frame =
        opts.still || !sprite || sprite.frames <= 1
          ? 0
          : Math.floor((opts.elapsedMs / 1000) * (sprite.fps || 2) + tier) % sprite.frames;
      drawSprite(ctx, city, `${id}_idle`, plot.x, plot.y, { frame });
    }
  }
}

/** Gulls over the harbour and glints on the water (Brightport only). */
export function drawHarbourLife(ctx: StageContext, elapsedMs: number, still: boolean): void {
  const t = still ? 0 : elapsedMs / 1000;
  [
    { x: 20, y: 96, speed: 7 },
    { x: 96, y: 82, speed: 5 },
    { x: 150, y: 108, speed: 9 },
  ].forEach((gull, i) => {
    const x = Math.round((gull.x + t * gull.speed) % (STAGE_WIDTH + 12)) - 6;
    const up = still || Math.floor(t * 3 + i) % 2 === 0;
    const wing = up ? -1 : 1;
    rect(ctx, x, gull.y, 1, 1, '#2a211c');
    rect(ctx, x - 2, gull.y + wing, 2, 1, '#fffaf0');
    rect(ctx, x + 1, gull.y + wing, 2, 1, '#fffaf0');
  });
  for (let i = 0; i < 10; i += 1) {
    if (!still && Math.floor(t * 2 + i * 1.7) % 4 !== 0) continue;
    rect(ctx, (i * 37 + 11) % STAGE_WIDTH, 128 + ((i * 13) % 26), 2, 1, '#fffaf0');
  }
}
