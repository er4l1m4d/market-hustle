/**
 * Business economy: costs, purchases, milestones, income, tap gain and world advance.
 *
 * Pure functions only: no store, timers, clock, DOM or React. Callers pass
 * `now` and world deltas explicitly; rate limiting is the pure
 * `consumeTapWindow` helper and lives in the store at runtime.
 */

import { BUSINESS_BASE_COSTS, BUSINESS_BASE_INCOME, CONSTANTS } from './config';
import { withProgress } from './progress';
import { costDiscountCount, isStaffUnlocked } from './staff';
import type { BuyMode, GameEvent, SaveV1 } from './types';

/** Relative tolerance for cost comparisons. */
export const EPSILON = 1e-9;

const TIER_COUNT = BUSINESS_BASE_COSTS.length;
const COST_GROWTH = 1.15;
const COST_GROWTH_SPAN = 0.15;
const MAX_BUY_LEVELS = CONSTANTS.MAX_BUY_LEVELS;
const MILESTONE_STEP = CONSTANTS.MILESTONE_STEP;

/** Doubling step for one tier: tier 0 doubles every 10 levels, the rest every 25. */
export function milestoneStep(tier: number): number {
  return CONSTANTS.MILESTONE_STEPS[tier] ?? MILESTONE_STEP;
}
/** Runtime validation list; typed wide so an invalid mode is still checked. */
const VALID_BUY_MODES: readonly unknown[] = [1, 10, 100, 'max'];

export type BuyBusinessReason = 'locked' | 'unaffordable' | 'invalid-mode' | 'invalid-tier';

export interface BuyBusinessResult {
  state: SaveV1;
  ok: boolean;
  reason?: BuyBusinessReason;
  levelsBought: number;
  cost: number;
  events: GameEvent[];
}

export interface AdvanceWorldResult {
  state: SaveV1;
  income: number;
}

export interface MainTapResult {
  state: SaveV1;
  gain: number;
  events: GameEvent[];
}

export interface TapWindowResult {
  accepted: boolean;
  history: number[];
}

function levelOf(save: SaveV1, tier: number): number {
  return save.economy.levels[tier] ?? 0;
}

function isValidTier(tier: number): boolean {
  return Number.isInteger(tier) && tier >= 0 && tier < TIER_COUNT;
}

/** Floating-point affordability check with a relative tolerance. */
export function canAfford(coins: number, cost: number): boolean {
  return coins + EPSILON * Math.max(1, cost) >= cost;
}

/** Discount factor from unlocked Baker/Mechanic, floored at 0.9. */
export function costFactor(save: SaveV1): number {
  return Math.max(0.9, 1 - 0.05 * costDiscountCount(save));
}

/** Cost of one level at `level`, before the bulk geometric series. */
export function costFor(
  level: number,
  tier: number,
  relocationCount: number,
  costFactorValue: number,
): number {
  const base = BUSINESS_BASE_COSTS[tier];
  if (base === undefined) return Number.POSITIVE_INFINITY;
  return base * 2 ** relocationCount * COST_GROWTH ** level * costFactorValue;
}

/** Geometric-series cost of `levels` consecutive levels starting at `firstCost`. */
export function buyCost(firstCost: number, levels: number): number {
  if (levels <= 0) return 0;
  return (firstCost * (COST_GROWTH ** levels - 1)) / COST_GROWTH_SPAN;
}

/** Cost of the next single level for a tier. */
export function nextLevelCost(save: SaveV1, tier: number): number {
  return costFor(levelOf(save, tier), tier, save.economy.relocationCount, costFactor(save));
}

/** Cost of the next `k` levels for a tier. */
export function bulkCost(save: SaveV1, tier: number, k: number): number {
  return buyCost(nextLevelCost(save, tier), k);
}

/**
 * Levels the player can afford right now, clamped to the per-press cap.
 * The log estimate is corrected against the exact bulk cost so boundary
 * values (exactly affordable / just short) stay consistent with `canAfford`.
 */
export function maxAffordableLevels(save: SaveV1, tier: number): number {
  if (!isValidTier(tier)) return 0;

  const firstCost = nextLevelCost(save, tier);
  if (!Number.isFinite(firstCost) || firstCost <= 0) return 0;

  const coins = save.economy.coins;
  if (Number.isNaN(coins) || coins <= 0) return 0;

  const estimate = Math.log(1 + (coins * COST_GROWTH_SPAN) / firstCost) / Math.log(COST_GROWTH);
  let levels = Math.min(MAX_BUY_LEVELS, Math.max(0, Math.floor(estimate)));

  while (levels > 0 && !canAfford(coins, buyCost(firstCost, levels))) {
    levels -= 1;
  }
  while (levels < MAX_BUY_LEVELS && canAfford(coins, buyCost(firstCost, levels + 1))) {
    levels += 1;
  }
  return levels;
}

/** True when a tier may be bought: tier 0, owned tiers, or a full milestone step in the previous tier. */
export function tierAvailable(save: SaveV1, tier: number): boolean {
  if (!isValidTier(tier)) return false;
  if (tier === 0) return true;
  return levelOf(save, tier) > 0 || levelOf(save, tier - 1) >= milestoneStep(tier - 1);
}

/** Next income-doubling milestone for a tier. */
export function nextMilestone(save: SaveV1, tier: number): { level: number; remaining: number } {
  const level = levelOf(save, tier);
  const step = milestoneStep(tier);
  const nextLevel = (Math.floor(level / step) + 1) * step;
  return { level: nextLevel, remaining: nextLevel - level };
}

/** One-off supplier deal multiplier per tier (×2 for tiers 0-2, ×3 for tiers 3-5). */
const DEAL_MULT = [2, 2, 2, 3, 3, 3] as const;

/** The multiplier a tier's supplier deal grants (×2 or ×3). */
export function dealMultiplier(tier: number): number {
  return DEAL_MULT[tier] ?? 1;
}
/** A deal costs this many next-level prices for its tier. */
const DEAL_COST_FACTOR = 25;

/** True when the tier's supplier deal has been bought this city. */
export function dealOwned(save: SaveV1, tier: number): boolean {
  return (save.economy.deals[tier] ?? 0) > 0;
}

/** Income multiplier from a bought supplier deal (1 when not bought). */
export function dealIncomeMultiplier(save: SaveV1, tier: number): number {
  return dealOwned(save, tier) ? (DEAL_MULT[tier] ?? 1) : 1;
}

/** Price of the tier's supplier deal, scaled off its next level cost. */
export function dealCost(save: SaveV1, tier: number): number {
  return nextLevelCost(save, tier) * DEAL_COST_FACTOR;
}

/** A deal is on offer once the tier is open and owned, and only once per city. */
export function dealAvailable(save: SaveV1, tier: number): boolean {
  return !dealOwned(save, tier) && tierAvailable(save, tier) && levelOf(save, tier) > 0;
}

/** Permanent relocation bonus and Cashier perk applied to all income. */
function globalIncomeMultiplier(save: SaveV1): number {
  const permanent = 1 + save.economy.permanentBonusPct / 100;
  const cashier = 1 + (isStaffUnlocked(save, 'cashier') ? 0.05 : 0);
  return permanent * cashier;
}

/** Unboosted income/s for one tier: base x level x milestone x global multipliers. */
export function incomePerTier(save: SaveV1, tier: number): number {
  const base = BUSINESS_BASE_INCOME[tier];
  const level = levelOf(save, tier);
  if (base === undefined || level <= 0) return 0;
  return (
    base * level * 2 ** Math.floor(level / milestoneStep(tier)) * dealIncomeMultiplier(save, tier) * globalIncomeMultiplier(save)
  );
}

/** Sum of unboosted income/s across all tiers. */
export function unboostedIncomePerSec(save: SaveV1): number {
  let total = 0;
  for (let tier = 0; tier < TIER_COUNT; tier += 1) total += incomePerTier(save, tier);
  return total;
}

/** Boost counts down in world time; any remaining time doubles income. */
export function boostActive(save: SaveV1): boolean {
  return save.boost.remainingMs > 0;
}

/** Income/s with the temporary boost applied. */
export function effectiveIncomePerSec(save: SaveV1): number {
  return unboostedIncomePerSec(save) * (boostActive(save) ? 2 : 1);
}

/** Coins per main-game tap: 1 + 5% of effective income, then the Hustle Badge. */
export function tapGain(save: SaveV1): number {
  const badge = save.achievements.claimedIds.includes('hustle-badge') ? 0.05 : 0;
  return (1 + 0.05 * effectiveIncomePerSec(save)) * (1 + badge);
}

/**
 * Buy `mode` levels of one tier. Fixed modes require the whole bulk cost to be
 * affordable; Max buys at least one level or is rejected. Purchases feed
 * `withProgress` so staff unlocks and achievement announcements are included.
 */
export function buyBusiness(save: SaveV1, tier: number, mode: BuyMode, now = 0): BuyBusinessResult {
  const reject = (reason: BuyBusinessReason): BuyBusinessResult => ({
    state: save,
    ok: false,
    reason,
    levelsBought: 0,
    cost: 0,
    events: [],
  });

  if (!isValidTier(tier)) return reject('invalid-tier');
  if (!tierAvailable(save, tier)) return reject('locked');
  if (!VALID_BUY_MODES.includes(mode)) return reject('invalid-mode');

  const levels = mode === 'max' ? maxAffordableLevels(save, tier) : mode;
  if (levels < 1) return reject('unaffordable');

  const cost = bulkCost(save, tier, levels);
  if (!canAfford(save.economy.coins, cost)) return reject('unaffordable');

  const previousLevel = levelOf(save, tier);
  const newLevel = previousLevel + levels;

  const events: GameEvent[] = [{ type: 'purchase', tier, levels, cost, sprint: false }];
  if (previousLevel === 0 && newLevel > 0) events.push({ type: 'unlock', tier });
  for (let level = previousLevel + 1; level <= newLevel; level += 1) {
    if (level % milestoneStep(tier) === 0) events.push({ type: 'milestone', tier, level });
  }

  const next: SaveV1 = {
    ...save,
    economy: {
      ...save.economy,
      coins: Math.max(0, save.economy.coins - cost),
      levels: save.economy.levels.map((value, index) => (index === tier ? newLevel : value)),
      counters: {
        ...save.economy.counters,
        levelsBought: save.economy.counters.levelsBought + levels,
      },
      bestLevelByTier: save.economy.bestLevelByTier.map((value, index) =>
        index === tier ? Math.max(value, newLevel) : value,
      ),
    },
    daily: {
      ...save.daily,
      counters: {
        ...save.daily.counters,
        levelsBought: save.daily.counters.levelsBought + levels,
      },
    },
  };

  const progressed = withProgress(save, next, events, now);
  return {
    state: progressed.state,
    ok: true,
    levelsBought: levels,
    cost,
    events: progressed.events,
  };
}

/**
 * Advance world time by `worldDeltaMs`: split the boost-active portion (x2),
 * credit income to coins/lifetime/city/daily counters, burn boost remaining
 * and the full cooldown, and count boosted ms for the boost_time goal.
 * Does not roll the calendar or touch day keys; the store does that.
 */
export function advanceWorld(save: SaveV1, worldDeltaMs: number): AdvanceWorldResult {
  const delta = Number.isFinite(worldDeltaMs) ? Math.max(0, worldDeltaMs) : 0;
  if (delta === 0) return { state: save, income: 0 };

  const boostRemaining = Math.max(0, save.boost.remainingMs);
  const boostedMs = Math.min(delta, boostRemaining);
  const normalMs = delta - boostedMs;
  const income = (unboostedIncomePerSec(save) / 1000) * (2 * boostedMs + normalMs);

  const state: SaveV1 = {
    ...save,
    economy: {
      ...save.economy,
      coins: save.economy.coins + income,
      lifetimeCoinsEarned: save.economy.lifetimeCoinsEarned + income,
      cityLifetimeCoins: save.economy.cityLifetimeCoins + income,
    },
    boost: {
      remainingMs: Math.max(0, save.boost.remainingMs - boostedMs),
      cooldownMs: Math.max(0, save.boost.cooldownMs - delta),
    },
    daily: {
      ...save.daily,
      counters: {
        ...save.daily.counters,
        coinsEarned: save.daily.counters.coinsEarned + income,
        boostMs: save.daily.counters.boostMs + boostedMs,
      },
    },
  };

  return { state, income };
}

/**
 * Rolling-window tap limiter. Entries at or before `now - windowMs` expire;
 * future timestamps (backwards clock) stay until they age out. A rejected tap
 * returns the pruned history without appending.
 */
export function consumeTapWindow(
  history: readonly number[],
  now: number,
  limit: number = CONSTANTS.TAP_LIMIT,
  windowMs: number = CONSTANTS.TAP_WINDOW_MS,
): TapWindowResult {
  const cutoff = now - windowMs;
  const pruned = history.filter((timestamp) => timestamp > cutoff);

  if (pruned.length < limit) {
    return { accepted: true, history: [...pruned, now] };
  }
  return { accepted: false, history: pruned.length > limit ? pruned.slice(-limit) : pruned };
}

/** One accepted main-game tap: credit the gain, count it, then reconcile progress. */
export function applyMainTap(save: SaveV1, now = 0): MainTapResult {
  const gain = tapGain(save);
  const events: GameEvent[] = [{ type: 'tap', source: 'main', gain }];

  const next: SaveV1 = {
    ...save,
    economy: {
      ...save.economy,
      coins: save.economy.coins + gain,
      lifetimeCoinsEarned: save.economy.lifetimeCoinsEarned + gain,
      cityLifetimeCoins: save.economy.cityLifetimeCoins + gain,
      counters: { ...save.economy.counters, taps: save.economy.counters.taps + 1 },
    },
    daily: {
      ...save.daily,
      counters: {
        ...save.daily.counters,
        taps: save.daily.counters.taps + 1,
        coinsEarned: save.daily.counters.coinsEarned + gain,
      },
    },
  };

  const progressed = withProgress(save, next, events, now);
  return { state: progressed.state, gain, events: progressed.events };
}
