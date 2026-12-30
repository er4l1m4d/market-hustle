import { describe, expect, it } from 'vitest';
import type { CustomersMeta } from '../atlas';
import {
  advanceCustomerSim,
  createCustomerSim,
  crowdForLevel,
  customerSpriteName,
  customerViews,
  frameCount,
} from '../customerSim';

/** Small fixture mirroring the shape (and timings) of public/art/customers.json. */
const META: CustomersMeta = {
  fps: 10,
  phases_in_frames: { walk_in: 12, order: 10, receive: 4, pay: 8, walk_out: 12 },
  crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
  stagger_frames: 15,
  floor_y: 201,
  slots_x: { person: [44, 122, 27], van: [30, 123, 3] },
  businesses: {
    street_stand: { type: 'person', looks: ['a', 'b', 'c'], item: 'drink' },
    grain_depot: { type: 'van', looks: ['a', 'a', 'a'], item: 'grain' },
  },
};

function at<T>(items: readonly T[], index: number): T {
  const value = items[index];
  if (value === undefined) throw new Error(`expected item at index ${String(index)}`);
  return value;
}

function simAt(ms: number, options: { businessId?: string; heroLevel?: number; reduceMotion?: boolean } = {}) {
  const sim = createCustomerSim(META, {
    businessId: options.businessId ?? 'street_stand',
    heroLevel: options.heroLevel ?? 0,
    ...(options.reduceMotion === undefined ? {} : { reduceMotion: options.reduceMotion }),
  });
  return advanceCustomerSim(sim, ms).sim;
}

function viewAt(ms: number, options: Parameters<typeof simAt>[1] = {}, index = 0) {
  return at(customerViews(simAt(ms, options)), index);
}

describe('crowdForLevel', () => {
  it('maps level brackets to 1/2/3 customers', () => {
    expect(crowdForLevel(META, 0)).toBe(1);
    expect(crowdForLevel(META, 24)).toBe(1);
    expect(crowdForLevel(META, 25)).toBe(2);
    expect(crowdForLevel(META, 49)).toBe(2);
    expect(crowdForLevel(META, 50)).toBe(3);
    expect(crowdForLevel(META, 100)).toBe(3);
  });

  it('treats a negative level as the first bracket', () => {
    expect(crowdForLevel(META, -3)).toBe(1);
  });
});

describe('frameCount', () => {
  it('returns the metadata frame count for each phase', () => {
    expect(frameCount(META, 'walk_in')).toBe(12);
    expect(frameCount(META, 'order')).toBe(10);
    expect(frameCount(META, 'receive')).toBe(4);
    expect(frameCount(META, 'pay')).toBe(8);
    expect(frameCount(META, 'walk_out')).toBe(12);
  });
});

describe('createCustomerSim', () => {
  it('starts at elapsed 0 with the crowd for the hero level', () => {
    const sim = createCustomerSim(META, { businessId: 'street_stand', heroLevel: 30 });
    expect(sim.crowd).toBe(2);
    expect(sim.elapsedMs).toBe(0);
    expect(sim.reduceMotion).toBe(false);
    expect(sim.businessId).toBe('street_stand');
    expect(sim.meta).toBe(META);
  });

  it('honours reduceMotion when asked', () => {
    const sim = createCustomerSim(META, { businessId: 'street_stand', heroLevel: 0, reduceMotion: true });
    expect(sim.reduceMotion).toBe(true);
  });
});

describe('customerViews', () => {
  it('shows only slot 0 at elapsed 0 for a single-customer crowd, walking in', () => {
    const views = customerViews(simAt(0));
    expect(views).toHaveLength(1);
    const view = at(views, 0);
    expect(view).toMatchObject({
      slot: 0,
      kind: 'person',
      look: 'a',
      item: 'drink',
      phase: 'walk_in',
      frame: 0,
      visible: true,
      bubble: null,
    });
    expect(view.y).toBe(201);
  });

  it('walks in from the left of the slot and alternates walk frames', () => {
    expect(viewAt(0).x).toBeLessThan(44);
    expect(viewAt(600).phase).toBe('walk_in');
    // 200ms -> 2 frames -> 0.2s * 5fps = frame 1; 400ms -> frame 0.
    expect(viewAt(200).frame).toBe(1);
    expect(viewAt(400).frame).toBe(0);
  });

  it('derives order, receive, pay and walk_out phases from the frame clock', () => {
    // 12 frames walk_in = 1200ms, order lasts 10 frames.
    expect(viewAt(1200)).toMatchObject({ phase: 'order', frame: 0, bubble: 'item' });
    // receive starts at 22 frames = 2200ms.
    expect(viewAt(2200)).toMatchObject({ phase: 'receive', bubble: 'item' });
    // pay starts at 26 frames = 2600ms.
    expect(viewAt(2600)).toMatchObject({ phase: 'pay', bubble: 'coin' });
    // walk_out starts at 34 frames = 3400ms.
    expect(viewAt(3400)).toMatchObject({ phase: 'walk_out', bubble: null });
    // total is 46 frames: at 4600ms slot 0 is hidden during the stagger gap.
    expect(viewAt(4600).visible).toBe(false);
    expect(viewAt(4599).visible).toBe(true);
  });

  it('returns every crowd slot, marking staggered ones invisible', () => {
    const views = customerViews(simAt(0, { heroLevel: 50 }));
    expect(views.map((view) => view.slot)).toEqual([0, 1, 2]);
    expect(at(views, 0).visible).toBe(true);
    // Slot 1 is 15 frames behind: local 46 -> in the gap, invisible.
    expect(at(views, 1).visible).toBe(false);
    // Slot 2 is 30 frames behind: local 31 -> visible during pay.
    expect(at(views, 2).visible).toBe(true);
    expect(at(views, 2).phase).toBe('pay');
  });

  it('uses the van slots and cust_van for a van business', () => {
    const walking = viewAt(0, { businessId: 'grain_depot' });
    expect(walking.kind).toBe('van');
    expect(customerSpriteName(walking)).toBe('cust_van');

    const parked = viewAt(1200, { businessId: 'grain_depot' });
    expect(parked.phase).toBe('order');
    expect(parked.x).toBe(30);
  });

  it('falls back to the first business when the id is unknown', () => {
    const view = viewAt(0, { businessId: 'not_a_business' });
    expect(view.kind).toBe('person');
    expect(view.item).toBe('drink');
    expect(view.look).toBe('a');
  });

  it('keeps the slot position under reduceMotion while still showing bubbles', () => {
    const walking = viewAt(600, { reduceMotion: true });
    expect(walking.x).toBe(44);
    expect(walking.y).toBe(201);
    expect(walking.phase).toBe('walk_in');

    const ordering = viewAt(1300, { reduceMotion: true });
    expect(ordering.bubble).toBe('item');
    expect(ordering.x).toBe(44);

    const paying = viewAt(2600, { reduceMotion: true });
    expect(paying.bubble).toBe('coin');
  });

  it('adds a one-pixel service bob while customers are ordering', () => {
    expect(viewAt(1200).phase).toBe('order');
    expect(viewAt(1200).bobOffset).toBe(0);
    expect(viewAt(1700).bobOffset).toBe(-1);
  });

  it('pops the payment bubble briefly and keeps it still under reduced motion', () => {
    expect(viewAt(2600).bubbleOffset).toBe(-2);
    expect(viewAt(2800).bubbleOffset).toBe(0);
    expect(viewAt(2600, { reduceMotion: true })).toMatchObject({
      bobOffset: 0,
      bubbleOffset: 0,
    });
  });

});

describe('customerSpriteName', () => {
  it('walks with the look-specific walk sprite and stands during other phases', () => {
    expect(customerSpriteName(viewAt(0))).toBe('cust_a_walk');
    expect(customerSpriteName(viewAt(1200))).toBe('cust_a_stand');
    expect(customerSpriteName(viewAt(3400))).toBe('cust_a_walk');
  });
});

describe('advanceCustomerSim', () => {
  it('does not rewind on a negative delta', () => {
    const sim = simAt(500);
    const result = advanceCustomerSim(sim, -250);
    expect(result.sim.elapsedMs).toBe(500);
    expect(result.payCount).toBe(0);
  });

  it('ignores a non-finite delta', () => {
    const sim = simAt(500);
    expect(advanceCustomerSim(sim, Number.NaN).sim.elapsedMs).toBe(500);
  });

  it('counts exactly one pay start per wave per slot', () => {
    let sim = createCustomerSim(META, { businessId: 'street_stand', heroLevel: 50 });
    let total = 0;
    for (let step = 0; step < 200; step += 1) {
      const result = advanceCustomerSim(sim, 100);
      sim = result.sim;
      total += result.payCount;
    }
    // 20s = 200 frames; cycle is 61 frames, pay starts at frame 26.
    // Each of the 3 staggered slots crosses 3 pay starts: 3 * 3 = 9.
    expect(total).toBe(9);
  });

  it('increments once at the pay boundary and not again within pay', () => {
    const before = advanceCustomerSim(
      createCustomerSim(META, { businessId: 'street_stand', heroLevel: 0 }),
      2599,
    );
    expect(before.payCount).toBe(0);
    const crossing = advanceCustomerSim(before.sim, 1);
    expect(crossing.payCount).toBe(1);
    const inside = advanceCustomerSim(crossing.sim, 100);
    expect(inside.payCount).toBe(0);
  });

  it('still counts pays under reduceMotion', () => {
    const sim = createCustomerSim(META, { businessId: 'street_stand', heroLevel: 0, reduceMotion: true });
    const result = advanceCustomerSim(sim, 2600);
    expect(result.payCount).toBe(1);
  });
});
