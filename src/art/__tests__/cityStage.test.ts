import { describe, expect, it } from 'vitest';
import type { Atlas, AtlasSprite } from '../atlas';
import {
  BACKGROUND_LAYERS,
  drawBackdrop,
  drawCityStage,
  drawSprite,
  fitBackdrop,
  heroSpriteNames,
  HERO_X,
  HERO_Y,
  STAGE_HEIGHT,
  type CityStageInput,
  type StageContext,
} from '../cityStage';
import { advanceCustomerSim, createCustomerSim } from '../customerSim';

interface DrawCall {
  image: unknown;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  alpha: number;
}

interface Recording {
  ctx: StageContext;
  draws: DrawCall[];
  fills: number[];
  state: { smoothing: boolean; alpha: number };
}

interface Transform {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

/** Recording 2D context that applies save/translate/scale like a real canvas. */
function recordingContext(): Recording {
  const draws: DrawCall[] = [];
  const fills: number[] = [];
  const state = { smoothing: true, alpha: 1 };
  let transform: Transform = { tx: 0, ty: 0, sx: 1, sy: 1 };
  const stack: Transform[] = [];
  const ctx = {
    get imageSmoothingEnabled() {
      return state.smoothing;
    },
    set imageSmoothingEnabled(value: boolean) {
      state.smoothing = value;
    },
    get globalAlpha() {
      return state.alpha;
    },
    set globalAlpha(value: number) {
      state.alpha = value;
    },
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    save: (): void => {
      stack.push({ ...transform });
    },
    restore: (): void => {
      const previous = stack.pop();
      if (previous !== undefined) transform = previous;
    },
    translate: (x: number, y: number): void => {
      transform = {
        ...transform,
        tx: transform.tx + x * transform.sx,
        ty: transform.ty + y * transform.sy,
      };
    },
    scale: (x: number, y: number): void => {
      transform = { ...transform, sx: transform.sx * x, sy: transform.sy * y };
    },
    drawImage: (
      image: CanvasImageSource,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ): void => {
      draws.push({
        image,
        sx,
        sy,
        sw,
        sh,
        dx: transform.tx + dx * transform.sx,
        dy: transform.ty + dy * transform.sy,
        dw: dw * transform.sx,
        dh: dh * transform.sy,
        alpha: state.alpha,
      });
    },
    fillRect: (): void => {
      fills.push(1);
    },
  };
  return { ctx: ctx as unknown as StageContext, draws, fills, state };
}

function sprite(name: string, x: number, w = 16, h = 24, frames = 1, fps = 0): AtlasSprite {
  return { name, x, y: 0, w, h, frames, fps };
}

function makeAtlas(sprites: AtlasSprite[]): Atlas {
  const byName: Record<string, AtlasSprite> = {};
  for (const entry of sprites) byName[entry.name] = entry;
  return {
    image: { width: 512, height: 512 } as unknown as CanvasImageSource,
    sprites: byName,
    json: { image: 'test.png', size: [512, 512], sprites },
  };
}

/** Background layers live in the city atlas at x=0..543. */
const CITY_BG_SPRITES: AtlasSprite[] = [
  sprite('bg_sky', 0, 180, 320),
  sprite('bg_skyline', 181, 180, 320),
  sprite('bg_midground', 362, 180, 320),
  sprite('bg_ground', 543, 180, 320),
];

/**
 * Decoy background entries in the common atlas with the same names but
 * different source rectangles, so a wrong-atlas lookup is caught.
 */
const COMMON_DECOY_BG_SPRITES: AtlasSprite[] = [
  sprite('bg_sky', 4000, 180, 320),
  sprite('bg_skyline', 4181, 180, 320),
  sprite('bg_midground', 4362, 180, 320),
  sprite('bg_ground', 4543, 180, 320),
];

// Unique source x per sprite so the recorded drawImage calls can be mapped back to names.
const COMMON_SPRITES: AtlasSprite[] = [
  ...COMMON_DECOY_BG_SPRITES,
  sprite('city_wipe', 600, 180, 320, 6, 10),
  sprite('cust_a_walk', 724, 16, 24, 2, 5),
  sprite('cust_a_stand', 740, 16, 24),
  sprite('cust_b_stand', 756, 16, 24),
  sprite('cust_c_stand', 950, 16, 24),
  sprite('cust_van', 772, 28, 24, 2, 10),
  sprite('cust_bubble', 800, 15, 16),
  sprite('coin', 815, 16, 16),
  sprite('item_drink', 831, 9, 9),
  sprite('tap_burst', 840, 32, 32, 4, 11),
  sprite('banner_welcome', 872, 128, 32),
];

const CITY_SPRITES: AtlasSprite[] = [
  ...CITY_BG_SPRITES,
  sprite('street_stand_locked', 2000, 64, 64),
  sprite('street_stand_flash', 2064, 64, 64),
  sprite('street_stand_idle', 2128, 64, 64, 2, 2),
];

const common = makeAtlas(COMMON_SPRITES);
const city = makeAtlas(CITY_SPRITES);

const nameBySourceX = new Map<number, string>();
for (const entry of [...COMMON_SPRITES, ...CITY_SPRITES]) nameBySourceX.set(entry.x, entry.name);

const decoyBgX = new Set(COMMON_DECOY_BG_SPRITES.map((entry) => entry.x));
const cityBgX = new Map(CITY_BG_SPRITES.map((entry) => [entry.name, entry.x] as const));
const CITY_WIPE = COMMON_SPRITES.find((entry) => entry.name === 'city_wipe') as AtlasSprite;

function drawnNames(recorded: Recording): string[] {
  return recorded.draws.map((call) => nameBySourceX.get(call.sx) ?? `unknown@${String(call.sx)}`);
}

function at<T>(items: readonly T[], index: number): T {
  const value = items[index];
  if (value === undefined) throw new Error(`expected item at index ${String(index)}`);
  return value;
}

function simAt(ms: number, heroLevel = 0, reduceMotion = false) {
  const sim = createCustomerSim(
    {
      fps: 10,
      phases_in_frames: { walk_in: 12, order: 10, receive: 4, pay: 8, walk_out: 12 },
      crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
      stagger_frames: 15,
      floor_y: 201,
      slots_x: { person: [44, 122, 27], van: [30, 123, 3] },
      businesses: { street_stand: { type: 'person', looks: ['a', 'b', 'c'], item: 'drink' } },
    },
    { businessId: 'street_stand', heroLevel, reduceMotion },
  );
  return advanceCustomerSim(sim, ms).sim;
}

function stageInput(overrides: Partial<CityStageInput> = {}): CityStageInput {
  return {
    common,
    city,
    cityIndex: 0,
    heroTier: 0,
    heroOwned: true,
    flash: false,
    sim: simAt(0),
    ...overrides,
  };
}

describe('BACKGROUND_LAYERS', () => {
  it('lists the parallax layers back to front', () => {
    expect(BACKGROUND_LAYERS).toEqual(['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground']);
  });
});

describe('drawSprite', () => {
  it('draws the exact source rect with integer destination coordinates', () => {
    const recorded = recordingContext();
    const atlas = makeAtlas([sprite('coin', 10, 16, 16, 2)]);
    drawSprite(recorded.ctx, atlas, 'coin', 5.4, 6.6, { frame: 1 });
    expect(recorded.draws).toEqual([
      { image: atlas.image, sx: 26, sy: 0, sw: 16, sh: 16, dx: 5, dy: 7, dw: 16, dh: 16, alpha: 1 },
    ]);
    expect(recorded.state.smoothing).toBe(false);
  });

  it('skips frames beyond the declared frame count', () => {
    const recorded = recordingContext();
    const atlas = makeAtlas([sprite('coin', 10, 16, 16, 2)]);
    drawSprite(recorded.ctx, atlas, 'coin', 0, 0, { frame: 2 });
    drawSprite(recorded.ctx, atlas, 'coin', 0, 0, { frame: -1 });
    expect(recorded.draws).toHaveLength(0);
  });

  it('skips unknown sprite names', () => {
    const recorded = recordingContext();
    drawSprite(recorded.ctx, common, 'missing_sprite', 0, 0);
    expect(recorded.draws).toHaveLength(0);
  });
});

describe('heroSpriteNames', () => {
  it('uses the business id for the given city and tier', () => {
    expect(heroSpriteNames('brightport', 2, true)).toEqual({
      idle: 'bakery_idle',
      flash: 'bakery_flash',
      locked: 'bakery_locked',
    });
    expect(heroSpriteNames('amberfield', 0, false).locked).toBe('fruit_cart_locked');
  });

  it('clamps out-of-range tiers to the last business', () => {
    expect(heroSpriteNames('brightport', 99, true).idle).toBe('hq_tower_idle');
  });
});

describe('drawCityStage', () => {
  it('draws the scene at the full 320px stage height', () => {
    expect(STAGE_HEIGHT).toBe(320);
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput());
    for (const call of recorded.draws.slice(0, 4)) {
      expect(call.dw).toBe(180);
      expect(call.dh).toBe(320);
      expect(call.dy).toBe(0);
    }
    expect(at(recorded.draws, 3).dh).toBe(STAGE_HEIGHT);
  });

  it('draws all four background layers from the city atlas, never the common decoys', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput());
    const firstFour = recorded.draws.slice(0, 4);
    expect(firstFour.map((call) => call.image)).toEqual([city.image, city.image, city.image, city.image]);
    expect(firstFour.map((call) => call.sx)).toEqual([
      cityBgX.get('bg_sky'),
      cityBgX.get('bg_skyline'),
      cityBgX.get('bg_midground'),
      cityBgX.get('bg_ground'),
    ]);
    expect(drawnNames(recorded).slice(0, 4)).toEqual([
      'bg_sky',
      'bg_skyline',
      'bg_midground',
      'bg_ground',
    ]);
    expect(recorded.draws.some((call) => decoyBgX.has(call.sx))).toBe(false);
  });

  it('draws background, hero and customers in order', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput());
    expect(drawnNames(recorded).slice(0, 6)).toEqual([
      'bg_sky',
      'bg_skyline',
      'bg_midground',
      'bg_ground',
      'street_stand_idle',
      'cust_a_walk',
    ]);
    const hero = at(recorded.draws, 4);
    expect(hero.image).toBe(city.image);
  });

  it('draws the city_wipe overlay from the common atlas when a wipe is active', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ wipe: { frame: 2 } }));
    const wipeIndex = recorded.draws.findIndex((call) => call.sx === CITY_WIPE.x + 2 * CITY_WIPE.w);
    expect(wipeIndex).toBeGreaterThan(4);
    const wipe = at(recorded.draws, wipeIndex);
    expect(wipe.image).toBe(common.image);
    expect(wipe.dx).toBe(0);
    expect(wipe.dy).toBe(0);

    const reduced = recordingContext();
    drawCityStage(reduced.ctx, stageInput({ wipe: { frame: 2 }, sim: simAt(0, 0, true) }));
    expect(reduced.draws.some((call) => call.sx === CITY_WIPE.x + 2 * CITY_WIPE.w)).toBe(false);
  });

  it('places the hero at the stage anchor', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput());
    const hero = at(recorded.draws, 4);
    expect(hero.dx).toBe(HERO_X);
    expect(hero.dy).toBe(HERO_Y);
    expect(HERO_X).toBe(58);
    expect(HERO_Y).toBe(134);
  });

  it('animates the idle hero at 2fps from the sim clock', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ sim: simAt(500) }));
    const hero = at(recorded.draws, 4);
    // 0.5s * 2fps = frame 1; idle sprite starts at x=2128 and is 64 wide.
    expect(hero.sx).toBe(2128 + 64);
  });

  it('draws the locked sprite when the tier is unowned', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ heroOwned: false }));
    expect(drawnNames(recorded)[4]).toBe('street_stand_locked');
  });

  it('draws the flash sprite only when flashing and motion is allowed', () => {
    const flashing = recordingContext();
    drawCityStage(flashing.ctx, stageInput({ flash: true }));
    expect(drawnNames(flashing)[4]).toBe('street_stand_flash');

    const reduced = recordingContext();
    drawCityStage(reduced.ctx, stageInput({ flash: true, sim: simAt(500, 0, true) }));
    expect(drawnNames(reduced)[4]).toBe('street_stand_idle');
    expect(at(reduced.draws, 4).sx).toBe(2128);
  });

  it('uses the static stand sprite for walking customers under reduceMotion', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ sim: simAt(600, 0, true) }));
    const customer = drawnNames(recorded)[5];
    expect(customer).toBe('cust_a_stand');
    expect(at(recorded.draws, 5).dx).toBe(44);
  });

  it('draws item bubbles during order and coin bubbles during pay', () => {
    const ordering = recordingContext();
    drawCityStage(ordering.ctx, stageInput({ sim: simAt(1200) }));
    const orderNames = drawnNames(ordering);
    expect(orderNames).toContain('cust_bubble');
    expect(orderNames).toContain('item_drink');
    const bubbleIndex = orderNames.indexOf('cust_bubble');
    expect(at(ordering.draws, bubbleIndex).dx).toBe(44 - 1);
    expect(at(ordering.draws, bubbleIndex).dy).toBe(201 - 26);
    expect(at(ordering.draws, bubbleIndex + 1).dx).toBe(44 - 1 + 3);
    expect(at(ordering.draws, bubbleIndex + 1).dy).toBe(201 - 26 + 3);

    const paying = recordingContext();
    drawCityStage(paying.ctx, stageInput({ sim: simAt(2600) }));
    expect(drawnNames(paying)).toContain('coin');
  });


  it('adds a one-pixel service bob and a short payment-bubble pop', () => {
    const serving = recordingContext();
    drawCityStage(serving.ctx, stageInput({ sim: simAt(1700) }));
    const servingCustomer = serving.draws.find((call) => call.sx === 740);
    expect(servingCustomer?.dy).toBe(200);

    const paying = recordingContext();
    drawCityStage(paying.ctx, stageInput({ sim: simAt(2600) }));
    const bubbleIndex = drawnNames(paying).indexOf('cust_bubble');
    expect(at(paying.draws, bubbleIndex).dy).toBe(201 - 26 - 2);
  });

  it('keeps customer service and payment feedback static under reduced motion', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ sim: simAt(2600, 0, true) }));
    const customer = recorded.draws.find((call) => call.sx === 740);
    const bubbleIndex = drawnNames(recorded).indexOf('cust_bubble');
    expect(customer?.dy).toBe(201);
    expect(at(recorded.draws, bubbleIndex).dy).toBe(201 - 26);
  });

  it('skips invisible staggered customers', () => {
    const recorded = recordingContext();
    drawCityStage(recorded.ctx, stageInput({ sim: simAt(0, 50) }));
    const customers = drawnNames(recorded).filter(
      (name) => name.startsWith('cust_') && name !== 'cust_bubble',
    );
    // Slot 0 walks in, slot 1 is in the gap, slot 2 (look c) is paying.
    expect(customers).toEqual(['cust_a_walk', 'cust_c_stand']);
  });

  it('draws particles unless reduceMotion is on', () => {
    const particles = [{ x: 10, y: 20, age: 0 }];

    const moving = recordingContext();
    drawCityStage(moving.ctx, stageInput({ particles }));
    expect(drawnNames(moving)).toContain('tap_burst');

    const reduced = recordingContext();
    drawCityStage(reduced.ctx, stageInput({ particles, sim: simAt(0, 0, true) }));
    expect(drawnNames(reduced)).not.toContain('tap_burst');
  });

  it('fades the banner but keeps it fully opaque under reduceMotion', () => {
    const fading = recordingContext();
    drawCityStage(fading.ctx, stageInput({ banner: { text: 'Welcome', alpha: 0.4 } }));
    const fadeIndex = drawnNames(fading).indexOf('banner_welcome');
    expect(fadeIndex).toBeGreaterThanOrEqual(0);
    expect(at(fading.draws, fadeIndex).alpha).toBe(0.4);
    expect(fading.state.alpha).toBe(1);

    const reduced = recordingContext();
    drawCityStage(reduced.ctx, stageInput({ banner: { text: 'Welcome', alpha: 0.4 }, sim: simAt(0, 0, true) }));
    const staticIndex = drawnNames(reduced).indexOf('banner_welcome');
    expect(staticIndex).toBeGreaterThanOrEqual(0);
    expect(at(reduced.draws, staticIndex).alpha).toBe(1);
    expect(reduced.state.alpha).toBe(1);
  });
});

describe('fitBackdrop', () => {
  it.each([
    { viewport: [360, 640], scale: 2, columns: 1, offsetX: 0, offsetY: 0, centerColumn: 0 },
    { viewport: [375, 667], scale: 2, columns: 2, offsetX: -172, offsetY: 27, centerColumn: 0 },
    { viewport: [390, 844], scale: 2, columns: 2, offsetX: -165, offsetY: 204, centerColumn: 1 },
    { viewport: [393, 852], scale: 2, columns: 2, offsetX: -163, offsetY: 212, centerColumn: 0 },
    { viewport: [768, 1024], scale: 3, columns: 2, offsetX: -156, offsetY: 64, centerColumn: 1 },
    { viewport: [1280, 800], scale: 3, columns: 3, offsetX: -170, offsetY: -160, centerColumn: 1 },
    { viewport: [1440, 900], scale: 3, columns: 3, offsetX: -90, offsetY: -60, centerColumn: 1 },
  ])(
    'fits $viewport at integer scale $scale',
    ({ viewport: [width, height], scale, columns, offsetX, offsetY, centerColumn }) => {
      const layout = fitBackdrop(width as number, height as number);
      expect(layout).toEqual({
        scale,
        tileWidth: 180 * scale,
        tileHeight: 320 * scale,
        columns,
        offsetX,
        offsetY,
        centerColumn,
        viewportWidth: width,
        viewportHeight: height,
      });
    },
  );

  it('defends against non-finite viewport sizes', () => {
    const layout = fitBackdrop(Number.NaN, Number.POSITIVE_INFINITY);
    expect(layout.columns).toBe(1);
    expect(layout.centerColumn).toBe(0);
    expect(layout.scale).toBe(2);
  });
});

describe('drawBackdrop', () => {
  const backgroundLayers = new Set(CITY_BG_SPRITES.map((entry) => entry.x));

  it('390x844: fills the top gap with city sky tiles and draws both columns from the city atlas', () => {
    const recorded = recordingContext();
    const layout = fitBackdrop(390, 844);
    drawBackdrop(recorded.ctx, stageInput(), layout);

    // No decoy background from the common atlas is ever drawn.
    expect(recorded.draws.some((call) => decoyBgX.has(call.sx))).toBe(false);

    const cityDraws = recorded.draws.filter((call) => call.image === city.image);
    const skyX = cityBgX.get('bg_sky');
    expect(skyX).toBeDefined();
    // Top gap is 204px tall -> one extra 640px sky tile per column at y = 204 - 640.
    const gapSky = cityDraws.filter((call) => call.sx === skyX && call.dy === -436);
    expect(gapSky.map((call) => call.dx).sort((a, b) => a - b)).toEqual([-165, 195]);
    for (const tile of gapSky) {
      expect(tile.image).toBe(city.image);
      expect(tile.dw).toBe(360);
      expect(tile.dh).toBe(640);
    }

    // Every column gets the four background layers at the scene offset.
    const columnBg = cityDraws.filter((call) => call.dy === 204 && backgroundLayers.has(call.sx));
    expect(columnBg).toHaveLength(8);
    expect(columnBg.filter((call) => call.sx === skyX)).toHaveLength(2);
    expect(columnBg.every((call) => call.image === city.image && call.dw === 360 && call.dh === 640)).toBe(
      true,
    );

    // Hero is drawn once, in the centre column at 2x scale.
    const heroDraws = recorded.draws.filter((call) => call.sx === 2128);
    expect(heroDraws).toHaveLength(1);
    const hero = at(heroDraws, 0);
    expect(hero.image).toBe(city.image);
    expect(hero.dx).toBe(-165 + 360 + HERO_X * 2);
    expect(hero.dy).toBe(204 + HERO_Y * 2);
    expect(hero.dw).toBe(128);
    expect(hero.dh).toBe(128);

    // Customers are drawn once too (the dynamic pass runs only in the centre column).
    expect(recorded.draws.filter((call) => call.sx === 724)).toHaveLength(1);
  });

  it('draws city_wipe from the common atlas once per column when a wipe is active', () => {
    const recorded = recordingContext();
    const layout = fitBackdrop(390, 844);
    drawBackdrop(recorded.ctx, stageInput({ wipe: { frame: 1 } }), layout);

    const wipes = recorded.draws.filter((call) => call.sx === CITY_WIPE.x + CITY_WIPE.w);
    expect(wipes).toHaveLength(2);
    expect(wipes.map((call) => call.dx).sort((a, b) => a - b)).toEqual([-165, 195]);
    for (const wipe of wipes) {
      expect(wipe.image).toBe(common.image);
      expect(wipe.dy).toBe(204);
      expect(wipe.dw).toBe(360);
      expect(wipe.dh).toBe(640);
    }

    const reduced = recordingContext();
    drawBackdrop(
      reduced.ctx,
      stageInput({ wipe: { frame: 1 }, sim: simAt(0, 0, true) }),
      layout,
    );
    expect(reduced.draws.some((call) => call.sx === CITY_WIPE.x + CITY_WIPE.w)).toBe(false);
  });

  it('1280x800: no sky gap fill, three columns of backgrounds and one dynamic pass', () => {
    const recorded = recordingContext();
    const layout = fitBackdrop(1280, 800);
    drawBackdrop(recorded.ctx, stageInput(), layout);

    const cityDraws = recorded.draws.filter((call) => call.image === city.image);
    const skyX = cityBgX.get('bg_sky');
    expect(cityDraws.some((call) => call.dy < -160)).toBe(false);
    const columnBg = cityDraws.filter((call) => call.dy === -160 && backgroundLayers.has(call.sx));
    expect(columnBg).toHaveLength(12);
    expect(columnBg.filter((call) => call.sx === skyX)).toHaveLength(3);
    expect(columnBg.map((call) => call.dx).sort((a, b) => a - b)).toEqual([
      -170, -170, -170, -170, 370, 370, 370, 370, 910, 910, 910, 910,
    ]);

    const heroDraws = recorded.draws.filter((call) => call.sx === 2128);
    expect(heroDraws).toHaveLength(1);
    const hero = at(heroDraws, 0);
    // centreColumn 1: -170 + 540 + 58 * 3.
    expect(hero.dx).toBe(-170 + 540 + HERO_X * 3);
    expect(hero.dy).toBe(-160 + HERO_Y * 3);
    expect(hero.dw).toBe(192);
    expect(recorded.draws.filter((call) => call.sx === 724)).toHaveLength(1);
  });
});
