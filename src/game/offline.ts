/**
 * Offline earnings: the capped haul calculation, load-time settlement and
 * collection. Pure functions only: no clock, DOM or React; callers pass `now`.
 */

import { CONSTANTS } from './config';
import { unboostedIncomePerSec } from './economy';
import { withProgress } from './progress';
import { offlineCapMs } from './staff';
import type { GameEvent, OfflineHaul, SaveV1 } from './types';

export interface OfflineSettlement {
  mode: 'none' | 'silent' | 'pending';
  state: SaveV1;
  haul?: OfflineHaul;
}

export interface SimulatedOffline {
  state: SaveV1;
  haul: OfflineHaul;
}

export interface CollectOfflineResult {
  state: SaveV1;
  events: GameEvent[];
}

function clampElapsed(elapsedMs: number): number {
  return Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
}

function nonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * The offline haul for an absence: capped time split into boosted and normal
 * portions using the departure boost, with boost/cooldown burned by the full
 * real elapsed time (even past the cap). Negative or non-finite elapsed is 0.
 */
export function computeOfflineHaul(
  save: SaveV1,
  elapsedMs: number,
  kind: OfflineHaul['kind'],
  now: number,
): OfflineHaul {
  const rawElapsedMs = clampElapsed(elapsedMs);
  const capMs = offlineCapMs(save);
  const countedMs = Math.min(rawElapsedMs, capMs);

  const boostRemainingMs = nonNegative(save.boost.remainingMs);
  const boostedMs = Math.min(countedMs, boostRemainingMs);
  const normalMs = countedMs - boostedMs;

  const totalCoins = (unboostedIncomePerSec(save) / 1000) * (2 * boostedMs + normalMs);

  return {
    kind,
    computedAt: now,
    rawElapsedMs,
    countedMs,
    boostedMs,
    normalMs,
    totalCoins,
    capped: rawElapsedMs > capMs,
    capMs,
    afterBoostMs: nonNegative(save.boost.remainingMs - rawElapsedMs),
    afterCooldownMs: nonNegative(save.boost.cooldownMs - rawElapsedMs),
  };
}

/**
 * Settle offline time on load. A meaningful absence (>= 60s with income) stays
 * pending: the state is returned untouched so a refresh recomputes the same
 * haul. Otherwise the earnings are credited silently (or nothing happened) and
 * lastSeenAt/boost/cooldown are consumed.
 */
export function settleOfflineOnLoad(save: SaveV1, now: number): OfflineSettlement {
  const elapsedMs = clampElapsed(now - save.meta.lastSeenAt);
  const haul = computeOfflineHaul(save, elapsedMs, 'normal', now);
  const lastSeenAt = Math.max(save.meta.lastSeenAt, now);
  const income = unboostedIncomePerSec(save);

  if (elapsedMs <= 0 || !(income > 0)) {
    return {
      mode: 'none',
      state: {
        ...save,
        meta: { ...save.meta, lastSeenAt },
        boost: { remainingMs: haul.afterBoostMs, cooldownMs: haul.afterCooldownMs },
      },
    };
  }

  if (elapsedMs < CONSTANTS.OFFLINE_MIN_ELAPSED_MS) {
    const amount = haul.totalCoins;
    return {
      mode: 'silent',
      haul,
      state: {
        ...save,
        meta: { ...save.meta, lastSeenAt },
        boost: { remainingMs: haul.afterBoostMs, cooldownMs: haul.afterCooldownMs },
        economy: {
          ...save.economy,
          coins: save.economy.coins + amount,
          lifetimeCoinsEarned: save.economy.lifetimeCoinsEarned + amount,
          cityLifetimeCoins: save.economy.cityLifetimeCoins + amount,
        },
        daily: {
          ...save.daily,
          counters: {
            ...save.daily.counters,
            coinsEarned: save.daily.counters.coinsEarned + amount,
          },
        },
      },
    };
  }

  return { mode: 'pending', state: save, haul };
}

/**
 * Preview tool: compute an 8-hour synthetic haul and burn boost/cooldown as if
 * it had already passed. lastSeenAt is untouched and nothing is credited yet.
 */
export function simulateOffline8h(save: SaveV1, now: number): SimulatedOffline {
  const haul = computeOfflineHaul(save, CONSTANTS.OFFLINE_BASE_CAP_MS, 'simulated', now);
  return {
    haul,
    state: {
      ...save,
      boost: { remainingMs: haul.afterBoostMs, cooldownMs: haul.afterCooldownMs },
    },
  };
}

/**
 * Credit a haul exactly once: coins/lifetime/city/daily coins, one offline-haul
 * counter on each of economy and daily, and the haul's burned boost/cooldown.
 * Advances lastSeenAt only when `touchLastSeen` (normal pending collection).
 */
export function collectOfflineHaul(
  save: SaveV1,
  haul: OfflineHaul,
  now: number,
  touchLastSeen = false,
): CollectOfflineResult {
  const amount = haul.totalCoins;

  const next: SaveV1 = {
    ...save,
    meta: touchLastSeen ? { ...save.meta, lastSeenAt: now } : save.meta,
    boost: { remainingMs: haul.afterBoostMs, cooldownMs: haul.afterCooldownMs },
    economy: {
      ...save.economy,
      coins: save.economy.coins + amount,
      lifetimeCoinsEarned: save.economy.lifetimeCoinsEarned + amount,
      cityLifetimeCoins: save.economy.cityLifetimeCoins + amount,
      counters: {
        ...save.economy.counters,
        offlineHauls: save.economy.counters.offlineHauls + 1,
      },
    },
    daily: {
      ...save.daily,
      counters: {
        ...save.daily.counters,
        coinsEarned: save.daily.counters.coinsEarned + amount,
        offlineHauls: save.daily.counters.offlineHauls + 1,
      },
    },
  };

  const events: GameEvent[] = [
    { type: 'offlineCollected', amount, simulated: haul.kind === 'simulated' },
  ];
  const progressed = withProgress(save, next, events, now);
  return { state: progressed.state, events: progressed.events };
}
