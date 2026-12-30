/**
 * Canvas drawing helpers for the city stage and pixel text.
 *
 * Everything here is a pure function of its arguments: the caller owns the
 * canvas, the clock and the animation loop. Contexts are typed structurally so
 * tests can pass a recording fake instead of a real 2D context.
 */

import { CITY_DEFS } from '../game/config';
import type { CityId } from '../game/types';
import type { Atlas, AtlasSprite } from './atlas';
import { customerSpriteName, customerViews, type CustomerSim, type CustomerView } from './customerSim';

/** Parallax layers drawn back to front, each covering the logical stage. */
export const BACKGROUND_LAYERS = ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground'] as const;

/** Logical stage size in art pixels. */
export const STAGE_WIDTH = 180;
export const STAGE_HEIGHT = 320;

/** Hero building anchor on the stage. */
export const HERO_X = 58;
export const HERO_Y = 134;

/** The slice of CanvasRenderingContext2D the stage helpers rely on. */
export interface StageContext {
  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  imageSmoothingEnabled: boolean;
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalCompositeOperation: GlobalCompositeOperation;
  globalAlpha: number;
  /** Optional transform hooks; real 2D contexts provide all of them. */
  save?(): void;
  restore?(): void;
  translate?(x: number, y: number): void;
  scale?(x: number, y: number): void;
}

export interface HeroTier {
  tier: number;
  owned: boolean;
  level: number;
}

export interface HeroSpriteNames {
  idle: string;
  flash: string;
  locked: string;
}

export interface StageParticle {
  x: number;
  y: number;
  age: number;
}

export interface CityStageInput {
  common: Atlas;
  city: Atlas;
  cityIndex: number;
  heroTier: number;
  heroOwned: boolean;
  flash: boolean;
  /** Set when the caller lays out the buildings itself. */
  hideHero?: boolean;
  sim: CustomerSim;
  banner?: { text: string; alpha: number };
  particles?: StageParticle[];
  /** Relocation wipe overlay frame; omitted when no wipe is running. */
  wipe?: { frame: number };
}

export type PixelTextColor = 'ink' | 'gold' | 'cream' | 'teal' | 'brick';

export const PIXEL_TEXT_COLORS: Record<PixelTextColor, string> = {
  ink: '#2a211c',
  gold: '#f2b63c',
  cream: '#f7efe1',
  teal: '#2f8f83',
  brick: '#b44a32',
};

/** Highest owned tier (index with level > 0), or tier 0 locked at level 0. */
export function heroTierFromLevels(levels: number[]): HeroTier {
  let owned = -1;
  for (let index = 0; index < levels.length; index += 1) {
    if ((levels[index] ?? 0) > 0) owned = index;
  }
  if (owned < 0) return { tier: 0, owned: false, level: 0 };
  return { tier: owned, owned: true, level: levels[owned] ?? 0 };
}

/** Sprite names for the hero building in `city` at `tier`. */
export function heroSpriteNames(city: CityId, tier: number, owned: boolean): HeroSpriteNames {
  const def = CITY_DEFS.find((entry) => entry.id === city) ?? CITY_DEFS[0];
  const ids = def.businessIds;
  // An unowned hero is always the first (locked) business.
  const requested = owned ? tier : 0;
  const index = Math.min(Math.max(0, Math.floor(requested)), ids.length - 1);
  const id = ids[index] ?? 'street_stand';
  return {
    idle: `${id}_idle`,
    flash: `${id}_flash`,
    locked: `${id}_locked`,
  };
}

/**
 * Draw one atlas frame at integer coordinates with smoothing disabled.
 * Frames outside the sprite's declared frame count are skipped.
 */
export function drawSprite(
  ctx: StageContext,
  atlas: Atlas,
  name: string,
  x: number,
  y: number,
  opts: { frame?: number } = {},
): void {
  const sprite = atlas.sprites[name];
  if (!sprite) return;

  const frame = Math.floor(opts.frame ?? 0);
  if (frame < 0 || frame >= sprite.frames) return;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlas.image,
    sprite.x + frame * sprite.w,
    sprite.y,
    sprite.w,
    sprite.h,
    Math.round(x),
    Math.round(y),
    sprite.w,
    sprite.h,
  );
}

/** Draw the four parallax background layers from the city atlas at the scene origin. */
export function drawCityBackground(ctx: StageContext, input: CityStageInput): void {
  for (const layer of BACKGROUND_LAYERS) drawSprite(ctx, input.city, layer, 0, 0);
}

/** Draw the hero building, customers, pay particles and welcome banner. */
export function drawCityDynamic(ctx: StageContext, input: CityStageInput): void {
  const { common, city, sim } = input;

  const cityDef = CITY_DEFS[input.cityIndex] ?? CITY_DEFS[0];
  const names = heroSpriteNames(cityDef.id, input.heroTier, input.heroOwned);

  if (input.hideHero) {
    // Buildings are already on screen.
  } else if (!input.heroOwned) {
    drawSprite(ctx, city, names.locked, HERO_X, HERO_Y);
  } else if (input.flash && !sim.reduceMotion) {
    drawSprite(ctx, city, names.flash, HERO_X, HERO_Y);
  } else {
    const idle = city.sprites[names.idle];
    const frame = sim.reduceMotion ? 0 : idleFrame(idle, sim.elapsedMs);
    drawSprite(ctx, city, names.idle, HERO_X, HERO_Y, { frame });
  }

  const views = customerViews(sim)
    .filter((view) => view.visible)
    .sort((a, b) => a.x - b.x);
  for (const view of views) drawCustomer(ctx, common, view, sim);

  if (!sim.reduceMotion && input.particles) {
    for (const particle of input.particles) drawParticle(ctx, common, particle);
  }

  if (input.banner) drawBanner(ctx, common, input.banner, sim.reduceMotion);
}

/** Draw the full 180x320 inline stage: background, hero building, customers, effects. */
export function drawCityStage(ctx: StageContext, input: CityStageInput): void {
  drawCityBackground(ctx, input);
  drawCityDynamic(ctx, input);
  if (input.wipe !== undefined && !input.sim.reduceMotion) {
    drawSprite(ctx, input.common, 'city_wipe', 0, 0, { frame: input.wipe.frame });
  }
}

export interface BackdropLayout {
  scale: 2 | 3;
  /** Viewport width of one 180px-wide scene column. */
  tileWidth: number;
  /** Viewport height of one 320px-tall scene column. */
  tileHeight: number;
  columns: number;
  offsetX: number;
  offsetY: number;
  centerColumn: number;
  viewportWidth: number;
  viewportHeight: number;
}

/**
 * Fit the 180x320 scene to a viewport with integer 2x/3x scaling. Columns are
 * centred horizontally; the scene is pinned to the bottom edge of the viewport
 * (negative offsetY crops the sky, positive leaves a gap filled with sky tiles).
 */
export function fitBackdrop(viewportWidth: number, viewportHeight: number): BackdropLayout {
  const width = Number.isFinite(viewportWidth) ? Math.max(0, viewportWidth) : 0;
  const height = Number.isFinite(viewportHeight) ? Math.max(0, viewportHeight) : 0;
  const scale: 2 | 3 = width < 540 ? 2 : 3;
  const tileWidth = STAGE_WIDTH * scale;
  const tileHeight = STAGE_HEIGHT * scale;
  const columns = Math.max(1, Math.ceil(width / tileWidth));
  // Pinned floor-left formula; `|| 0` normalises -0 when the tiles fit exactly.
  const offsetX = -Math.floor((columns * tileWidth - width) / 2) || 0;
  const offsetY = height - tileHeight;
  const centerColumn = Math.min(
    Math.max(Math.floor((width / 2 - offsetX) / tileWidth), 0),
    columns - 1,
  );
  return {
    scale,
    tileWidth,
    tileHeight,
    columns,
    offsetX,
    offsetY,
    centerColumn,
    viewportWidth: width,
    viewportHeight: height,
  };
}

function inTile(
  ctx: StageContext,
  x: number,
  y: number,
  scale: number,
  draw: () => void,
): void {
  ctx.save?.();
  ctx.translate?.(x, y);
  ctx.scale?.(scale, scale);
  try {
    draw();
  } finally {
    ctx.restore?.();
  }
}

/**
 * Draw the full-viewport backdrop: sky tiles above a tall viewport, one scene
 * column per tile (backgrounds from the city atlas only), the dynamic scene
 * once in the centre column, and the relocation wipe across every column.
 */
export function drawBackdrop(
  ctx: StageContext,
  input: CityStageInput,
  layout: BackdropLayout,
): void {
  const { scale, tileWidth, tileHeight, columns, offsetX, offsetY, centerColumn } = layout;
  const gapTiles = Math.ceil(Math.max(0, offsetY) / tileHeight);

  for (let col = 0; col < columns; col += 1) {
    const colX = offsetX + col * tileWidth;
    for (let k = 1; k <= gapTiles; k += 1) {
      const y = offsetY - k * tileHeight;
      inTile(ctx, colX, y, scale, () => {
        drawSprite(ctx, input.city, 'bg_sky', 0, 0);
      });
    }
  }

  for (let col = 0; col < columns; col += 1) {
    inTile(ctx, offsetX + col * tileWidth, offsetY, scale, () => {
      drawCityBackground(ctx, input);
    });
  }

  inTile(ctx, offsetX + centerColumn * tileWidth, offsetY, scale, () => {
    drawCityDynamic(ctx, input);
  });

  if (input.wipe !== undefined && !input.sim.reduceMotion) {
    const wipe = input.wipe;
    for (let col = 0; col < columns; col += 1) {
      inTile(ctx, offsetX + col * tileWidth, offsetY, scale, () => {
        drawSprite(ctx, input.common, 'city_wipe', 0, 0, { frame: wipe.frame });
      });
    }
  }
}

/** Draw uppercase pixel text from the common atlas, tinted per glyph. */
export function drawPixelText(
  ctx: StageContext,
  atlas: Atlas,
  text: string,
  opts: { size: number; color?: PixelTextColor },
): void {
  const size = Math.max(1, Math.floor(opts.size));
  const tint = PIXEL_TEXT_COLORS[opts.color ?? 'ink'];
  const normalized = normalizePixelText(text);
  ctx.imageSmoothingEnabled = false;

  for (let index = 0; index < normalized.length; index += 1) {
    const glyphName = glyphNameFor(normalized[index] ?? ' ');
    if (!glyphName) continue;
    const sprite = atlas.sprites[glyphName];
    if (!sprite) continue;

    const x = index * 6 * size;
    ctx.drawImage(atlas.image, sprite.x, sprite.y, sprite.w, sprite.h, x, 0, sprite.w * size, sprite.h * size);

    const previous = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.fillRect(x, 0, sprite.w * size, sprite.h * size);
    ctx.globalCompositeOperation = previous;
  }
}

/** Uppercase text, mapping unsupported characters to spaces. */
export function normalizePixelText(text: string): string {
  // split('') keeps one cell per UTF-16 unit, matching the canvas width math
  // (text.length * 6 * size) even for surrogate pairs.
  return text
    .toUpperCase()
    .split('')
    .map((char) => (glyphNameFor(char) ? char : ' '))
    .join('');
}

const SPECIAL_GLYPHS: Record<string, string> = {
  '.': 'dot',
  ',': 'comma',
  '!': 'excl',
  '?': 'question',
  '-': 'dash',
  ':': 'colon',
  "'": 'apos',
  '+': 'plus',
};

function glyphNameFor(char: string): string | null {
  if (/^[A-Z0-9]$/.test(char)) return `font_${char}`;
  const special = SPECIAL_GLYPHS[char];
  return special ? `font_${special}` : null;
}

function idleFrame(sprite: AtlasSprite | undefined, elapsedMs: number): number {
  if (!sprite || sprite.frames <= 1) return 0;
  const fps = sprite.fps > 0 ? sprite.fps : 2;
  return Math.floor((Math.max(0, elapsedMs) / 1000) * fps) % sprite.frames;
}

function drawCustomer(ctx: StageContext, common: Atlas, view: CustomerView, sim: CustomerSim): void {
  const walking = view.phase === 'walk_in' || view.phase === 'walk_out';
  const standName = view.kind === 'van' ? 'cust_van' : `cust_${view.look}_stand`;
  const spriteName = sim.reduceMotion && walking ? standName : customerSpriteName(view);
  const frame = sim.reduceMotion && walking ? 0 : view.frame;

  drawSprite(ctx, common, spriteName, view.x, view.y + view.bobOffset, { frame });

  if (!view.bubble) return;
  const bubbleY = view.y - 26 + view.bubbleOffset;
  drawSprite(ctx, common, 'cust_bubble', view.x - 1, bubbleY);
  const icon = view.bubble === 'coin' ? 'coin' : `item_${view.item}`;
  drawSprite(ctx, common, icon, view.x - 1 + 3, bubbleY + 3);
}

function drawParticle(ctx: StageContext, common: Atlas, particle: StageParticle): void {
  const sprite = common.sprites['tap_burst'];
  const frame = sprite && sprite.fps > 0 ? Math.floor((particle.age / 1000) * sprite.fps) : 0;
  drawSprite(ctx, common, 'tap_burst', particle.x, particle.y, { frame });
}

function drawBanner(
  ctx: StageContext,
  common: Atlas,
  banner: { text: string; alpha: number },
  reduceMotion: boolean,
): void {
  const sprite = common.sprites['banner_welcome'];
  if (!sprite) return;

  const alpha = reduceMotion ? 1 : Math.min(1, Math.max(0, banner.alpha));
  const x = Math.round((STAGE_WIDTH - sprite.w) / 2);
  const previousAlpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  drawSprite(ctx, common, 'banner_welcome', x, 8);
  ctx.globalAlpha = previousAlpha;
}
