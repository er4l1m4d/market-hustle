import { describe, expect, it } from 'vitest';
import type { Atlas, AtlasSprite } from '../atlas';
import {
  BACKGROUND_LAYERS,
  drawCityStage,
  drawSprite,
  heroSpriteNames,
  HERO_X,
  HERO_Y,
  type CityStageInput,
  type StageContext,
} from '../cityStage';
import { advanceCustomerSim, createCustomerSim } from '../customerSim';

interface DrawCall {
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

function recordingContext(): Recording {
  const draws: DrawCall[] = [];
  const fills: number[] = [];
  const state = { smoothing: true, alpha: 1 };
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
    drawImage: (
      _image: CanvasImageSource,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ): void => {
      draws.push({ sx, sy, sw, sh, dx, dy, dw, dh, alpha: state.alpha });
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

// Unique source x per sprite so the recorded drawImage calls can be mapped back to names.
const COMMON_SPRITES = [
  sprite('bg_sky', 0, 180, 320),
  sprite('bg_skyline', 181, 180, 320),
  sprite('bg_midground', 362, 180, 320),
  sprite('bg_ground', 543, 180, 320),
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

const CITY_SPRITES = [
  sprite('street_stand_locked', 2000, 64, 64),
  sprite('street_stand_flash', 2064, 64, 64),
  sprite('street_stand_idle', 2128, 64, 64, 2, 2),
];

const common = makeAtlas(COMMON_SPRITES);
const city = makeAtlas(CITY_SPRITES);

const nameBySourceX = new Map<number, string>();
for (const entry of [...COMMON_SPRITES, ...CITY_SPRITES]) nameBySourceX.set(entry.x, entry.name);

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
    expect(recorded.draws).toEqual([{ sx: 26, sy: 0, sw: 16, sh: 16, dx: 5, dy: 7, dw: 16, dh: 16, alpha: 1 }]);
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
