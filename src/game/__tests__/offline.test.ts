import { describe, expect, it } from 'vitest';
import {
  collectOfflineHaul,
  computeOfflineHaul,
  settleOfflineOnLoad,
  simulateOffline8h,
} from '../offline';
import { unboostedIncomePerSec } from '../economy';
import { makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Tier 1 at level 2 earns 5 x 2 = 10 coins/s. */
const INCOME_10 = { levels: [0, 2, 0, 0, 0, 0] };
/** Tier 1 at level 20 earns 5 x 20 = 100 coins/s. */
const INCOME_100 = { levels: [0, 20, 0, 0, 0, 0] };

function saveAgo(agoMs: number, overrides: Parameters<typeof makeSave>[1] = {}) {
  return makeSave(NOW - agoMs, overrides);
}

describe('computeOfflineHaul', () => {
  it('caps a 10h absence at 8h and pays the unboosted rate', () => {
    const save = saveAgo(10 * HOUR, { economy: INCOME_100 });
    expect(unboostedIncomePerSec(save)).toBe(100);

    const haul = computeOfflineHaul(save, 10 * HOUR, 'normal', NOW);

    expect(haul).toEqual({
      kind: 'normal',
      computedAt: NOW,
      rawElapsedMs: 10 * HOUR,
      countedMs: 8 * HOUR,
      boostedMs: 0,
      normalMs: 8 * HOUR,
      totalCoins: 100 * 28_800,
      capped: true,
      capMs: 8 * HOUR,
      afterBoostMs: 0,
      afterCooldownMs: 0,
    });
  });

  it('doubles the overlap with an active boost and burns it past the cap', () => {
    const save = saveAgo(2 * HOUR, {
      economy: INCOME_10,
      boost: { remainingMs: 30 * MINUTE, cooldownMs: 5 * MINUTE },
    });

    const haul = computeOfflineHaul(save, 2 * HOUR, 'normal', NOW);

    expect(haul.boostedMs).toBe(30 * MINUTE);
    expect(haul.normalMs).toBe(2 * HOUR - 30 * MINUTE);
    expect(haul.totalCoins).toBe(90_000);
    expect(haul.afterBoostMs).toBe(0);
    expect(haul.afterCooldownMs).toBe(0);
  });

  it('treats negative or non-finite elapsed as 0 and leaves the boost untouched', () => {
    const save = saveAgo(0, {
      economy: INCOME_10,
      boost: { remainingMs: HOUR, cooldownMs: MINUTE },
    });

    for (const elapsed of [-5_000, Number.NaN]) {
      const haul = computeOfflineHaul(save, elapsed, 'normal', NOW);
      expect(haul.rawElapsedMs).toBe(0);
      expect(haul.countedMs).toBe(0);
      expect(haul.totalCoins).toBe(0);
      expect(haul.capped).toBe(false);
      expect(haul.afterBoostMs).toBe(HOUR);
      expect(haul.afterCooldownMs).toBe(MINUTE);
    }
  });

  it('counts exactly the cap when elapsed equals it', () => {
    const haul = computeOfflineHaul(saveAgo(0, { economy: INCOME_10 }), 8 * HOUR, 'normal', NOW);
    expect(haul.countedMs).toBe(8 * HOUR);
    expect(haul.capped).toBe(false);
  });
});

describe('settleOfflineOnLoad', () => {
  it('caps at 8h, or 9h/10h/11h with Packer/Inventor', () => {
    const longAbsence = 20 * HOUR;
    const caps = {
      none: settleOfflineOnLoad(saveAgo(longAbsence, { economy: INCOME_100 }), NOW).haul?.capMs,
      packer: settleOfflineOnLoad(
        saveAgo(longAbsence, {
          economy: INCOME_100,
          staff: { unlockedIds: ['packer'], claimedSetIds: [] },
        }),
        NOW,
      ).haul?.capMs,
      inventor: settleOfflineOnLoad(
        saveAgo(longAbsence, {
          economy: INCOME_100,
          staff: { unlockedIds: ['inventor'], claimedSetIds: [] },
        }),
        NOW,
      ).haul?.capMs,
      both: settleOfflineOnLoad(
        saveAgo(longAbsence, {
          economy: INCOME_100,
          staff: { unlockedIds: ['packer', 'inventor'], claimedSetIds: [] },
        }),
        NOW,
      ).haul?.capMs,
    };

    expect(caps).toEqual({
      none: 8 * HOUR,
      packer: 9 * HOUR,
      inventor: 10 * HOUR,
      both: 11 * HOUR,
    });
  });

  it('counts 11h and burns boost/cooldown fully on a 20h absence', () => {
    const save = saveAgo(20 * HOUR, {
      economy: INCOME_100,
      boost: { remainingMs: HOUR, cooldownMs: 30 * MINUTE },
      staff: { unlockedIds: ['packer', 'inventor'], claimedSetIds: [] },
    });

    const haul = settleOfflineOnLoad(save, NOW).haul;

    expect(haul?.countedMs).toBe(11 * HOUR);
    expect(haul?.capped).toBe(true);
    expect(haul?.afterBoostMs).toBe(0);
    expect(haul?.afterCooldownMs).toBe(0);
  });

  it('credits an under-60s absence silently without counting an offline haul', () => {
    const save = saveAgo(59_999, {
      economy: { ...INCOME_10, coins: 500, counters: { offlineHauls: 2 } },
      boost: { remainingMs: MINUTE, cooldownMs: MINUTE },
      daily: { counters: { offlineHauls: 3 } },
    });

    const settle = settleOfflineOnLoad(save, NOW);

    expect(settle.mode).toBe('silent');
    // The whole absence overlaps the 1-minute boost, so it pays at 2x: 10 * 2 * 59.999.
    expect(settle.haul?.totalCoins).toBeCloseTo(1_199.98, 6);
    expect(settle.state.economy.coins).toBeCloseTo(1_699.98, 6);
    expect(settle.state.economy.lifetimeCoinsEarned).toBeCloseTo(1_199.98, 6);
    expect(settle.state.economy.cityLifetimeCoins).toBeCloseTo(1_199.98, 6);
    expect(settle.state.daily.counters.coinsEarned).toBeCloseTo(1_199.98, 6);
    expect(settle.state.economy.counters.offlineHauls).toBe(2);
    expect(settle.state.daily.counters.offlineHauls).toBe(3);
    expect(settle.state.meta.lastSeenAt).toBe(NOW);
    expect(settle.state.boost.remainingMs).toBeCloseTo(1, 6);
    expect(settle.state.boost.cooldownMs).toBeCloseTo(1, 6);
  });

  it('holds a >=60s haul pending without touching the saved state', () => {
    const save = saveAgo(2 * HOUR, { economy: { ...INCOME_10, coins: 777 } });

    const settle = settleOfflineOnLoad(save, NOW);

    expect(settle.mode).toBe('pending');
    expect(settle.state).toBe(save);
    expect(settle.state.meta.lastSeenAt).toBe(NOW - 2 * HOUR);
    expect(settle.state.economy.coins).toBe(777);
    expect(settle.state.economy.counters.offlineHauls).toBe(0);
  });

  it('recomputes the same pending haul from the same lastSeenAt at a later now', () => {
    const save = saveAgo(2 * HOUR, { economy: INCOME_10 });
    const first = settleOfflineOnLoad(save, NOW);
    const later = settleOfflineOnLoad(first.state, NOW + 30 * MINUTE);

    expect(first.mode).toBe('pending');
    expect(later.mode).toBe('pending');
    expect(later.haul?.rawElapsedMs).toBe(2 * HOUR + 30 * MINUTE);
    expect(later.haul?.computedAt).toBe(NOW + 30 * MINUTE);
    expect(later.haul?.totalCoins).toBe(10 * ((2 * HOUR + 30 * MINUTE) / 1000));
  });

  it('returns none for zero income even after 8h, without counting a haul', () => {
    const save = saveAgo(8 * HOUR, { boost: { remainingMs: HOUR, cooldownMs: MINUTE } });

    const settle = settleOfflineOnLoad(save, NOW);

    expect(settle.mode).toBe('none');
    expect(settle.haul).toBeUndefined();
    expect(settle.state.economy.counters.offlineHauls).toBe(0);
    expect(settle.state.daily.counters.offlineHauls).toBe(0);
    expect(settle.state.meta.lastSeenAt).toBe(NOW);
    expect(settle.state.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
  });

  it('returns none and keeps lastSeenAt when the clock moved backwards', () => {
    const save = makeSave(NOW);
    const settle = settleOfflineOnLoad(save, NOW - HOUR);

    expect(settle.mode).toBe('none');
    expect(settle.state.meta.lastSeenAt).toBe(NOW);
  });
});

describe('collectOfflineHaul', () => {
  it('credits coins, lifetime, city and daily counters once and sets lastSeenAt', () => {
    const save = saveAgo(2 * HOUR, {
      economy: {
        ...INCOME_10,
        coins: 100,
        lifetimeCoinsEarned: 1_000,
        cityLifetimeCoins: 50,
        counters: { offlineHauls: 4 },
      },
      daily: { counters: { coinsEarned: 10, offlineHauls: 2 } },
      boost: { remainingMs: 30 * MINUTE, cooldownMs: 5 * MINUTE },
    });
    const settle = settleOfflineOnLoad(save, NOW);
    const haul = settle.haul;
    if (!haul) throw new Error('expected a pending haul');

    const result = collectOfflineHaul(settle.state, haul, NOW, true);

    expect(result.state.economy.coins).toBeCloseTo(100 + haul.totalCoins, 6);
    expect(result.state.economy.lifetimeCoinsEarned).toBeCloseTo(1_000 + haul.totalCoins, 6);
    expect(result.state.economy.cityLifetimeCoins).toBeCloseTo(50 + haul.totalCoins, 6);
    expect(result.state.daily.counters.coinsEarned).toBeCloseTo(10 + haul.totalCoins, 6);
    expect(result.state.economy.counters.offlineHauls).toBe(5);
    expect(result.state.daily.counters.offlineHauls).toBe(3);
    expect(result.state.meta.lastSeenAt).toBe(NOW);
    expect(result.state.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(result.events[0]).toEqual({
      type: 'offlineCollected',
      amount: haul.totalCoins,
      simulated: false,
    });

    // Pure: the input save is untouched.
    expect(save.economy.coins).toBe(100);
    expect(save.economy.counters.offlineHauls).toBe(4);
  });

  it('does not advance lastSeenAt unless asked to', () => {
    const save = saveAgo(2 * HOUR, { economy: INCOME_10 });
    const settle = settleOfflineOnLoad(save, NOW);
    if (!settle.haul) throw new Error('expected a pending haul');

    const result = collectOfflineHaul(settle.state, settle.haul, NOW);

    expect(result.state.meta.lastSeenAt).toBe(save.meta.lastSeenAt);
  });
});

describe('simulateOffline8h', () => {
  it('burns boost/cooldown immediately, returns a simulated haul, and keeps lastSeenAt', () => {
    const save = saveAgo(HOUR, {
      economy: INCOME_100,
      boost: { remainingMs: HOUR, cooldownMs: 30 * MINUTE },
    });

    const sim = simulateOffline8h(save, NOW);

    expect(sim.haul.kind).toBe('simulated');
    expect(sim.haul.rawElapsedMs).toBe(8 * HOUR);
    expect(sim.haul.totalCoins).toBe(100 * (2 * 3_600 + 7 * 3_600));
    expect(sim.state.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(sim.state.meta.lastSeenAt).toBe(save.meta.lastSeenAt);
    expect(sim.state.economy.coins).toBe(save.economy.coins);

    const collect = collectOfflineHaul(sim.state, sim.haul, NOW);

    expect(collect.state.meta.lastSeenAt).toBe(save.meta.lastSeenAt);
    expect(collect.state.economy.coins).toBe(save.economy.coins + sim.haul.totalCoins);
    expect(collect.state.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(collect.events[0]).toEqual({
      type: 'offlineCollected',
      amount: sim.haul.totalCoins,
      simulated: true,
    });
  });
});
