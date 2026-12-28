import { describe, expect, it } from 'vitest';
import {
  EPSILON,
  advanceWorld,
  applyMainTap,
  boostActive,
  bulkCost,
  buyBusiness,
  buyCost,
  canAfford,
  consumeTapWindow,
  costFactor,
  costFor,
  effectiveIncomePerSec,
  incomePerTier,
  maxAffordableLevels,
  nextLevelCost,
  nextMilestone,
  tapGain,
  tierAvailable,
  unboostedIncomePerSec,
} from '../economy';
import type { BuyMode, SaveV1, StaffId } from '../types';
import { makeSave, type DeepPartialSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();

function fresh(overrides: DeepPartialSave = {}): SaveV1 {
  return makeSave(NOW, overrides);
}

function withLevels(save: SaveV1, levels: number[]): SaveV1 {
  return { ...save, economy: { ...save.economy, levels } };
}

function withBestLevels(save: SaveV1, bestLevelByTier: number[]): SaveV1 {
  return { ...save, economy: { ...save.economy, bestLevelByTier } };
}

function withStaff(save: SaveV1, ...ids: StaffId[]): SaveV1 {
  return { ...save, staff: { ...save.staff, unlockedIds: ids } };
}

describe('canAfford', () => {
  it('allows a relative floating-point tolerance', () => {
    expect(EPSILON).toBe(1e-9);
    expect(canAfford(10, 10)).toBe(true);
    expect(canAfford(0, 0)).toBe(true);
    expect(canAfford(10 - 1e-10, 10)).toBe(true);
    expect(canAfford(9.99, 10)).toBe(false);
    expect(canAfford(Number.POSITIVE_INFINITY, 10)).toBe(true);
  });
});

describe('costFor / nextLevelCost / bulkCost', () => {
  it('uses the base cost at level 0 in Brightport', () => {
    expect(costFor(0, 0, 0, 1)).toBe(10);
    expect(nextLevelCost(fresh(), 0)).toBe(10);
    expect(bulkCost(fresh(), 0, 10)).toBeCloseTo((10 * (1.15 ** 10 - 1)) / 0.15, 10);
  });

  it('grows 1.15x per level', () => {
    expect(costFor(2, 0, 0, 1)).toBeCloseTo(10 * 1.15 ** 2, 10);
  });

  it('doubles per relocation', () => {
    expect(nextLevelCost(fresh({ economy: { relocationCount: 1 } }), 0)).toBe(20);
    expect(nextLevelCost(fresh({ economy: { relocationCount: 2 } }), 0)).toBe(40);
  });

  it('applies Baker and Mechanic discounts with a 0.9 floor', () => {
    expect(costFactor(fresh())).toBe(1);
    expect(costFactor(withStaff(fresh(), 'baker'))).toBeCloseTo(0.95, 12);
    expect(costFactor(withStaff(fresh(), 'mechanic'))).toBeCloseTo(0.95, 12);
    expect(costFactor(withStaff(fresh(), 'baker', 'mechanic'))).toBe(0.9);

    expect(nextLevelCost(withStaff(fresh(), 'baker'), 0)).toBeCloseTo(9.5, 10);
    expect(nextLevelCost(withStaff(fresh(), 'baker', 'mechanic'), 0)).toBeCloseTo(9, 10);
  });

  it('returns 0 bulk cost for zero levels and Infinity for an unknown tier', () => {
    expect(buyCost(10, 0)).toBe(0);
    expect(bulkCost(fresh(), 0, 0)).toBe(0);
    expect(nextLevelCost(fresh(), 6)).toBe(Number.POSITIVE_INFINITY);
    expect(bulkCost(fresh(), 6, 1)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('maxAffordableLevels', () => {
  it('is 0 with no coins', () => {
    expect(maxAffordableLevels(fresh(), 0)).toBe(0);
  });

  it('reaches the exact boundary when the bulk cost is exactly affordable', () => {
    expect(maxAffordableLevels(fresh({ economy: { coins: bulkCost(fresh(), 0, 10) } }), 0)).toBe(10);
    expect(maxAffordableLevels(fresh({ economy: { coins: bulkCost(fresh(), 0, 1000) } }), 0)).toBe(1000);
  });

  it('drops one level just below the boundary (outside tolerance)', () => {
    expect(maxAffordableLevels(fresh({ economy: { coins: bulkCost(fresh(), 0, 10) - 0.01 } }), 0)).toBe(9);
    expect(maxAffordableLevels(fresh({ economy: { coins: 9.99 } }), 0)).toBe(0);
  });

  it('clamps to 1000 levels per press', () => {
    // 1e30 coins only affords ~463 levels at tier 0, so use a value past the clamp.
    expect(maxAffordableLevels(fresh({ economy: { coins: 1e100 } }), 0)).toBe(1000);
    expect(maxAffordableLevels(fresh({ economy: { coins: Number.POSITIVE_INFINITY } }), 0)).toBe(1000);
  });

  it('is 0 for an unknown tier', () => {
    expect(maxAffordableLevels(fresh({ economy: { coins: 1e30 } }), 6)).toBe(0);
  });
});

describe('tierAvailable', () => {
  it('always allows tier 0 and rejects outside 0-5', () => {
    expect(tierAvailable(fresh(), 0)).toBe(true);
    expect(tierAvailable(fresh(), -1)).toBe(false);
    expect(tierAvailable(fresh(), 6)).toBe(false);
    expect(tierAvailable(fresh(), 1.5)).toBe(false);
  });

  it('unlocks the next tier at its milestone step (10 for tier 0)', () => {
    expect(tierAvailable(fresh(), 1)).toBe(false);
    const withTier0 = withLevels(fresh(), [10, 0, 0, 0, 0, 0]);
    expect(tierAvailable(withTier0, 1)).toBe(true);
    expect(tierAvailable(withTier0, 2)).toBe(false);
    expect(tierAvailable(withLevels(fresh(), [9, 0, 0, 0, 0, 0]), 1)).toBe(false);
    expect(tierAvailable(withLevels(fresh(), [0, 24, 0, 0, 0, 0]), 2)).toBe(false);
    expect(tierAvailable(withLevels(fresh(), [0, 25, 0, 0, 0, 0]), 2)).toBe(true);
  });

  it('keeps a tier available once it is owned', () => {
    expect(tierAvailable(withLevels(fresh(), [0, 1, 0, 0, 0, 0]), 1)).toBe(true);
  });
});

describe('nextMilestone', () => {
  it('reports the next milestone and the levels remaining', () => {
    expect(nextMilestone(fresh(), 0)).toEqual({ level: 10, remaining: 10 });
    expect(nextMilestone(withLevels(fresh(), [9, 0, 0, 0, 0, 0]), 0)).toEqual({ level: 10, remaining: 1 });
    expect(nextMilestone(withLevels(fresh(), [10, 0, 0, 0, 0, 0]), 0)).toEqual({ level: 20, remaining: 10 });
    expect(nextMilestone(withLevels(fresh(), [99, 0, 0, 0, 0, 0]), 0)).toEqual({ level: 100, remaining: 1 });
    expect(nextMilestone(withLevels(fresh(), [0, 25, 0, 0, 0, 0]), 1)).toEqual({ level: 50, remaining: 25 });
  });
});

describe('income', () => {
  it('is baseIncome x level x 2^milestones reached', () => {
    expect(incomePerTier(withLevels(fresh(), [25, 0, 0, 0, 0, 0]), 0)).toBeCloseTo(0.5 * 25 * 4, 10);
    expect(incomePerTier(withLevels(fresh(), [0, 0, 0, 0, 0, 0]), 0)).toBe(0);
    expect(incomePerTier(withLevels(fresh(), [0, 10, 0, 0, 0, 0]), 1)).toBeCloseTo(5 * 10, 10);
    expect(incomePerTier(withLevels(fresh(), [50, 0, 0, 0, 0, 0]), 0)).toBeCloseTo(0.5 * 50 * 32, 10);
  });

  it('applies the permanent bonus and Cashier multipliers', () => {
    const save = withStaff(
      withLevels(fresh({ economy: { permanentBonusPct: 50 } }), [25, 0, 0, 0, 0, 0]),
      'cashier',
    );
    expect(incomePerTier(save, 0)).toBeCloseTo(0.5 * 25 * 4 * 1.5 * 1.05, 10);
  });

  it('sums every tier and doubles while boosted', () => {
    const save = withLevels(fresh(), [25, 10, 0, 0, 0, 0]);
    expect(unboostedIncomePerSec(save)).toBeCloseTo(50 + 50, 10);
    expect(boostActive(save)).toBe(false);
    expect(effectiveIncomePerSec(save)).toBeCloseTo(100, 10);

    const boosted = { ...save, boost: { remainingMs: 5000, cooldownMs: 0 } };
    expect(boostActive(boosted)).toBe(true);
    expect(effectiveIncomePerSec(boosted)).toBeCloseTo(200, 10);
  });
});

describe('tapGain', () => {
  it('is 1 with no income and is not boosted by the flat base', () => {
    expect(tapGain(fresh())).toBe(1);
    expect(tapGain(fresh({ boost: { remainingMs: 5000 } }))).toBe(1);
  });

  it('adds 5% of effective income', () => {
    const save = withLevels(fresh(), [20, 0, 0, 0, 0, 0]);
    expect(tapGain(save)).toBeCloseTo(1 + 0.05 * 40, 10);

    const boosted = { ...save, boost: { remainingMs: 5000, cooldownMs: 0 } };
    expect(tapGain(boosted)).toBeCloseTo(1 + 0.05 * 80, 10);
  });

  it('applies the Hustle Badge only once claimed', () => {
    const unclaimed = fresh();
    const claimed = fresh({ achievements: { claimedIds: ['hustle-badge'] } });
    expect(tapGain(unclaimed)).toBe(1);
    expect(tapGain(claimed)).toBeCloseTo(1.05, 10);

    const both = withLevels(
      fresh({
        boost: { remainingMs: 5000 },
        achievements: { claimedIds: ['hustle-badge'] },
      }),
      [20, 0, 0, 0, 0, 0],
    );
    expect(tapGain(both)).toBeCloseTo((1 + 0.05 * 80) * 1.05, 10);
  });
});

describe('buyBusiness', () => {
  it('buys a fixed amount, debits coins and updates counters and best levels', () => {
    const save = fresh({ economy: { coins: 1_000_000, cityLifetimeCoins: 777 } });
    const cost = bulkCost(save, 0, 10);
    const result = buyBusiness(save, 0, 10);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.levelsBought).toBe(10);
    expect(result.cost).toBeCloseTo(cost, 8);
    expect(result.state.economy.levels).toEqual([10, 0, 0, 0, 0, 0]);
    expect(result.state.economy.bestLevelByTier).toEqual([10, 0, 0, 0, 0, 0]);
    expect(result.state.economy.counters.levelsBought).toBe(10);
    expect(result.state.daily.counters.levelsBought).toBe(10);
    expect(result.state.economy.cityLifetimeCoins).toBe(777);
    expect(result.state.economy.coins).toBeCloseTo(1_000_000 - cost, 8);
    expect(result.events).toEqual([
      { type: 'purchase', tier: 0, levels: 10, cost: result.cost, sprint: false },
      { type: 'unlock', tier: 0 },
      { type: 'milestone', tier: 0, level: 10 },
    ]);
    // Input is untouched.
    expect(save.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
    expect(save.economy.coins).toBe(1_000_000);
  });

  it('emits a milestone event for every milestone crossed', () => {
    const cases: Array<{ level: number; milestone: number }> = [
      { level: 9, milestone: 10 },
      { level: 19, milestone: 20 },
      { level: 29, milestone: 30 },
    ];
    for (const { level, milestone } of cases) {
      const save = withBestLevels(
        withLevels(fresh({ economy: { coins: 1e9 } }), [level, 0, 0, 0, 0, 0]),
        [25, 0, 0, 0, 0, 0],
      );
      const result = buyBusiness(save, 0, 1);
      expect(result.ok).toBe(true);
      expect(result.events).toEqual([
        { type: 'purchase', tier: 0, levels: 1, cost: result.cost, sprint: false },
        { type: 'milestone', tier: 0, level: milestone },
      ]);
    }
  });

  it('announces achievements unlocked by a first milestone', () => {
    const result = buyBusiness(fresh({ economy: { coins: 1e9 } }), 0, 100);
    expect(result.events).toContainEqual({ type: 'achievementReady', achievementId: 'mg-first-lv25' });
  });

  it('unlocks Baker when tier 1 reaches level 10', () => {
    const save = fresh({ economy: { coins: 1e9, levels: [25, 0, 0, 0, 0, 0] } });
    const result = buyBusiness(save, 1, 10);

    expect(result.ok).toBe(true);
    expect(result.state.economy.bestLevelByTier).toEqual([0, 10, 0, 0, 0, 0]);
    expect(result.state.staff.unlockedIds).toEqual(['baker']);
    expect(result.events).toEqual([
      { type: 'purchase', tier: 1, levels: 10, cost: result.cost, sprint: false },
      { type: 'unlock', tier: 1 },
      { type: 'staffUnlocked', staffId: 'baker' },
    ]);
  });

  it('buys Max up to the per-press cap', () => {
    const result = buyBusiness(fresh({ economy: { coins: 1e100 } }), 0, 'max');
    expect(result.ok).toBe(true);
    expect(result.levelsBought).toBe(1000);
    expect(result.state.economy.levels[0]).toBe(1000);
  });

  it('rejects invalid tiers, locked tiers, invalid modes and unaffordable purchases', () => {
    const save = fresh({ economy: { coins: 1000 } });

    const invalidTier = buyBusiness(save, 6, 1);
    expect(invalidTier).toMatchObject({
      ok: false,
      reason: 'invalid-tier',
      levelsBought: 0,
      cost: 0,
      events: [],
    });
    expect(invalidTier.state).toBe(save);

    const locked = buyBusiness(save, 1, 1);
    expect(locked).toMatchObject({ ok: false, reason: 'locked', levelsBought: 0, cost: 0, events: [] });
    expect(locked.state).toBe(save);

    const invalidMode = buyBusiness(save, 0, 2 as BuyMode);
    expect(invalidMode).toMatchObject({ ok: false, reason: 'invalid-mode', levelsBought: 0, cost: 0 });
    expect(invalidMode.state).toBe(save);

    const unaffordable = buyBusiness(fresh(), 0, 1);
    expect(unaffordable).toMatchObject({ ok: false, reason: 'unaffordable', levelsBought: 0, cost: 0 });
    expect(unaffordable.state).toEqual(fresh());

    const maxUnaffordable = buyBusiness(fresh(), 0, 'max');
    expect(maxUnaffordable).toMatchObject({ ok: false, reason: 'unaffordable', levelsBought: 0 });
  });

  it('disables a fixed buy just below the bulk cost and allows it exactly at cost', () => {
    const cost10 = bulkCost(fresh(), 0, 10);
    const almost = buyBusiness(fresh({ economy: { coins: cost10 - 0.01 } }), 0, 10);
    expect(almost.ok).toBe(false);
    expect(almost.reason).toBe('unaffordable');

    const exact = buyBusiness(fresh({ economy: { coins: cost10 } }), 0, 10);
    expect(exact.ok).toBe(true);
    expect(exact.levelsBought).toBe(10);
  });
});

describe('consumeTapWindow', () => {
  it('accepts ten taps per rolling second and rejects the eleventh', () => {
    let history: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      const result = consumeTapWindow(history, i * 100);
      expect(result.accepted).toBe(true);
      history = result.history;
    }
    expect(history).toEqual([0, 100, 200, 300, 400, 500, 600, 700, 800, 900]);
    expect(history.length).toBe(10);

    const rejected = consumeTapWindow(history, 999);
    expect(rejected.accepted).toBe(false);
    expect(rejected.history).toEqual(history);

    const accepted = consumeTapWindow(history, 1000);
    expect(accepted.accepted).toBe(true);
    expect(accepted.history).toEqual([100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
    expect(accepted.history.length).toBe(10);
  });

  it('honours custom limits and windows', () => {
    const first = consumeTapWindow([], 0, 2, 500);
    expect(first).toEqual({ accepted: true, history: [0] });

    const full = consumeTapWindow([0, 10], 20, 2, 500);
    expect(full.accepted).toBe(false);
    expect(full.history).toEqual([0, 10]);
  });

  it('counts future timestamps from a backwards clock until they age out', () => {
    const history = Array.from({ length: 10 }, () => 2000);
    expect(consumeTapWindow(history, 1000).accepted).toBe(false);
    expect(consumeTapWindow(history, 2999).accepted).toBe(false);

    const aged = consumeTapWindow(history, 3000);
    expect(aged.accepted).toBe(true);
    expect(aged.history).toEqual([3000]);
  });

  it('never returns more than limit entries', () => {
    const oversized = Array.from({ length: 12 }, (_, i) => i);
    const result = consumeTapWindow(oversized, 11, 10, 1000);
    expect(result.accepted).toBe(false);
    expect(result.history.length).toBe(10);
  });
});

describe('applyMainTap', () => {
  it('credits the gain to every counter and emits one tap event', () => {
    const save = fresh();
    const result = applyMainTap(save);

    expect(result.gain).toBe(1);
    expect(result.state.economy.coins).toBe(1);
    expect(result.state.economy.lifetimeCoinsEarned).toBe(1);
    expect(result.state.economy.cityLifetimeCoins).toBe(1);
    expect(result.state.daily.counters.coinsEarned).toBe(1);
    expect(result.state.economy.counters.taps).toBe(1);
    expect(result.state.daily.counters.taps).toBe(1);
    expect(result.events).toEqual([{ type: 'tap', source: 'main', gain: 1 }]);

    expect(save.economy.coins).toBe(0);
    expect(save.economy.counters.taps).toBe(0);
  });

  it('unlocks the Cashier on the 25th tap', () => {
    const save = fresh({ economy: { counters: { taps: 24 } } });
    const result = applyMainTap(save, NOW);

    expect(result.state.economy.counters.taps).toBe(25);
    expect(result.state.staff.unlockedIds).toEqual(['cashier']);
    expect(result.events).toEqual([
      { type: 'tap', source: 'main', gain: 1 },
      { type: 'staffUnlocked', staffId: 'cashier' },
    ]);
  });

  it('uses boost and Hustle Badge in the gain', () => {
    const save = withLevels(
      fresh({ boost: { remainingMs: 5000 }, achievements: { claimedIds: ['hustle-badge'] } }),
      [20, 0, 0, 0, 0, 0],
    );
    const result = applyMainTap(save);
    expect(result.gain).toBeCloseTo((1 + 0.05 * 80) * 1.05, 10);
    expect(result.state.economy.coins).toBeCloseTo(result.gain, 10);
  });
});

describe('advanceWorld', () => {
  it('returns the same state for zero, negative or non-finite deltas', () => {
    const save = fresh();
    const zero = advanceWorld(save, 0);
    expect(zero.income).toBe(0);
    expect(zero.state).toBe(save);
    expect(advanceWorld(save, -500).state).toBe(save);
    expect(advanceWorld(save, Number.NaN).state).toBe(save);
  });

  it('credits one second of income at 10/s', () => {
    const save = withLevels(fresh(), [10, 0, 0, 0, 0, 0]);
    const result = advanceWorld(save, 1000);

    expect(result.income).toBeCloseTo(10, 8);
    expect(result.state.economy.coins).toBeCloseTo(10, 8);
    expect(result.state.economy.lifetimeCoinsEarned).toBeCloseTo(10, 8);
    expect(result.state.economy.cityLifetimeCoins).toBeCloseTo(10, 8);
    expect(result.state.daily.counters.coinsEarned).toBeCloseTo(10, 8);
    expect(result.state.daily.counters.boostMs).toBe(0);
    expect(save.economy.coins).toBe(0);
  });

  it('splits boosted and normal portions and burns the full cooldown', () => {
    const save = withLevels(fresh({ boost: { remainingMs: 30_000, cooldownMs: 90_000 } }), [20, 0, 0, 0, 0, 0]);
    const result = advanceWorld(save, 60_000);

    expect(result.income).toBeCloseTo(40 * (2 * 30 + 30), 8);
    expect(result.state.boost).toEqual({ remainingMs: 0, cooldownMs: 30_000 });
    expect(result.state.daily.counters.boostMs).toBe(30_000);
    expect(result.state.daily.counters.coinsEarned).toBeCloseTo(3600, 8);
  });

  it('floors boost and cooldown at zero', () => {
    const save = fresh({ boost: { remainingMs: 5_000, cooldownMs: 1_000 } });
    const result = advanceWorld(save, 60_000);
    expect(result.state.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
  });

  it('does not roll the calendar or touch day keys', () => {
    const save = withLevels(
      fresh({ daily: { dayKey: '1999-01-01' }, ads: { dayKey: '1999-01-01' } }),
      [20, 0, 0, 0, 0, 0],
    );
    const result = advanceWorld(save, 1000);
    expect(result.state.daily.dayKey).toBe('1999-01-01');
    expect(result.state.ads.dayKey).toBe('1999-01-01');
  });
});
