import { describe, expect, it } from 'vitest';
import {
  dealAvailable,
  dealCost,
  dealIncomeMultiplier,
  dealMultiplier,
  dealOwned,
  incomePerTier,
  nextLevelCost,
} from '../economy';
import { relocate } from '../relocation';
import { createTestStore, makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 5, 12, 0, 0).getTime();
const TARGET = 20_000_000_000;

describe('supplier deals', () => {
  it('is offered only once a tier is owned, and priced at 25 next levels', () => {
    const fresh = makeSave(NOW);
    expect(dealAvailable(fresh, 0)).toBe(false);

    const owned = makeSave(NOW, { economy: { levels: [1, 0, 0, 0, 0, 0] } });
    expect(dealAvailable(owned, 0)).toBe(true);
    expect(dealAvailable(owned, 1)).toBe(false);
    expect(dealCost(owned, 0)).toBeCloseTo(nextLevelCost(owned, 0) * 25, 8);
  });

  it('doubles income for tiers 0-2 and triples it for tiers 3-5', () => {
    const save = makeSave(NOW, { economy: { levels: [10, 10, 10, 10, 10, 10] } });
    const withDeals = { ...save, economy: { ...save.economy, deals: [1, 1, 1, 1, 1, 1] } };

    expect(dealMultiplier(0)).toBe(2);
    expect(dealMultiplier(5)).toBe(3);
    expect(dealIncomeMultiplier(withDeals, 0)).toBe(2);
    expect(incomePerTier(withDeals, 0)).toBeCloseTo(incomePerTier(save, 0) * 2, 8);
    expect(incomePerTier(withDeals, 3)).toBeCloseTo(incomePerTier(save, 3) * 3, 8);
    expect(dealOwned(withDeals, 2)).toBe(true);
  });

  it('resets every deal when the city changes', () => {
    const save = makeSave(NOW, {
      economy: {
        levels: [10, 0, 0, 0, 0, 0],
        deals: [1, 0, 0, 0, 0, 0],
        cityLifetimeCoins: TARGET,
        lifetimeCoinsEarned: TARGET,
      },
    });
    const moved = relocate(save, NOW);
    expect(moved.ok).toBe(true);
    expect(moved.state.economy.deals).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('buys through the store, debits coins and raises income', () => {
    const save = makeSave(NOW, { economy: { levels: [5, 0, 0, 0, 0, 0], coins: 1e9 } });
    const { store } = createTestStore({ save, now: NOW });
    const before = incomePerTier(store.getSnapshot().save, 0);
    const cost = dealCost(store.getSnapshot().save, 0);

    store.buyDeal(0);

    const after = store.getSnapshot().save;
    expect(after.economy.deals[0]).toBe(1);
    expect(after.economy.coins).toBeCloseTo(1e9 - cost, 6);
    expect(incomePerTier(after, 0)).toBeCloseTo(before * 2, 8);

    // A second press does nothing.
    const coins = after.economy.coins;
    store.buyDeal(0);
    expect(store.getSnapshot().save.economy.coins).toBe(coins);
  });

  it('refuses the deal when the coins are short', () => {
    const save = makeSave(NOW, { economy: { levels: [5, 0, 0, 0, 0, 0], coins: 0 } });
    const { store } = createTestStore({ save, now: NOW });
    store.buyDeal(0);
    expect(store.getSnapshot().save.economy.deals[0]).toBe(0);
  });
});
