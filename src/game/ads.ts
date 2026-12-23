/**
 * Boost and simulated reward-ad rules.
 *
 * Pure transitions only: no clock, DOM, storage or React; callers pass `now`.
 * Ticket uniqueness and single consumption are enforced by the runtime store,
 * and the store rolls the calendar day before starting or completing an ad.
 * `completeAdReward` therefore never rolls the ad/daily day keys itself.
 */

import { CONSTANTS } from './config';
import { withProgress } from './progress';
import { appendRp } from './rp';
import { adBoostDurationMs } from './staff';
import type { AdSession, GameEvent, SaveV1 } from './types';

/** Float slack so an exact boost-cap fit is not rejected by rounding. */
const STORAGE_TOLERANCE_MS = 1e-6;

export type AdUnavailableReason = 'ad_active' | 'daily_cap' | 'storage_full' | 'cooldown';

export interface AdAvailabilityContext {
  adActive: boolean;
}

export interface AdAvailability {
  eligible: boolean;
  reason: AdUnavailableReason | null;
  /** Cooldown left in ms; only present for the `cooldown` reason. */
  remainingMs?: number;
}

export interface CreateAdSessionResult {
  ok: boolean;
  session?: AdSession;
  availability: AdAvailability;
}

export interface CancelAdResult {
  cancelled: boolean;
  events: GameEvent[];
}

export interface AdRewardResult {
  state: SaveV1;
  events: GameEvent[];
}

/** Daily simulated-ad limit: 8 before the first relocation, 20 after. */
export function adDailyCap(save: SaveV1): 8 | 20 {
  return save.economy.relocationCount === 0
    ? CONSTANTS.AD_DAILY_CAP_BEFORE_RELOCATION
    : CONSTANTS.AD_DAILY_CAP_AFTER_RELOCATION;
}

/**
 * Whether another simulated ad can start, checked in precedence order:
 * already active, daily cap, boost storage, cooldown.
 */
export function adAvailability(save: SaveV1, ctx: AdAvailabilityContext): AdAvailability {
  if (ctx.adActive) {
    return { eligible: false, reason: 'ad_active' };
  }
  if (save.ads.watchedToday >= adDailyCap(save)) {
    return { eligible: false, reason: 'daily_cap' };
  }
  if (
    save.boost.remainingMs + adBoostDurationMs(save) >
    CONSTANTS.BOOST_CAP_MS + STORAGE_TOLERANCE_MS
  ) {
    return { eligible: false, reason: 'storage_full' };
  }
  if (save.boost.cooldownMs > 0) {
    return { eligible: false, reason: 'cooldown', remainingMs: save.boost.cooldownMs };
  }
  return { eligible: true, reason: null };
}

/** Player-facing copy for an unavailable reason (empty when eligible). */
export function adUnavailableMessage(
  reason: AdAvailability['reason'],
  remainingMs = 0,
): string {
  if (reason === 'ad_active') return 'Another simulated ad is already playing';
  if (reason === 'daily_cap') return 'Daily ad limit reached';
  if (reason === 'storage_full') return 'Boost storage full';
  if (reason === 'cooldown') return `Cooldown: ${String(Math.ceil(remainingMs / 1000))}s`;
  return '';
}

/**
 * Start a simulated ad when eligible. The boost duration is snapshotted now,
 * so an ad that unlocks the Performer still grants its pre-unlock duration.
 */
export function createAdSession(
  save: SaveV1,
  ticketId: string,
  now: number,
  ctx: AdAvailabilityContext,
): CreateAdSessionResult {
  const availability = adAvailability(save, ctx);
  if (!availability.eligible) {
    return { ok: false, availability };
  }
  return {
    ok: true,
    session: { ticketId, boostDurationMs: adBoostDurationMs(save), startedAt: now },
    availability,
  };
}

/** Cancel an ad only when the ticket matches; never touches save state. */
export function cancelAd(session: AdSession, ticketId: string): CancelAdResult {
  if (session.ticketId !== ticketId) {
    return { cancelled: false, events: [] };
  }
  return { cancelled: true, events: [{ type: 'adCancelled', ticketId }] };
}

/**
 * Apply a completed ad exactly once: +10 RP, the session's boost, a 20s
 * cooldown, and one ad watched on each counter, then post-action progress
 * (staff unlocks and achievement announcements).
 */
export function completeAdReward(save: SaveV1, session: AdSession, now: number): AdRewardResult {
  const withRp = appendRp(save, {
    type: 'ad',
    amount: CONSTANTS.AD_BOOST_RP,
    source: `ad:${session.ticketId}`,
    at: now,
  });

  const next: SaveV1 = {
    ...withRp,
    boost: {
      remainingMs: withRp.boost.remainingMs + session.boostDurationMs,
      cooldownMs: CONSTANTS.BOOST_COOLDOWN_MS,
    },
    ads: { ...withRp.ads, watchedToday: withRp.ads.watchedToday + 1 },
    economy: {
      ...withRp.economy,
      counters: { ...withRp.economy.counters, adsWatched: withRp.economy.counters.adsWatched + 1 },
    },
    daily: {
      ...withRp.daily,
      counters: { ...withRp.daily.counters, adsWatched: withRp.daily.counters.adsWatched + 1 },
    },
  };

  const events: GameEvent[] = [
    {
      type: 'adRewarded',
      rp: CONSTANTS.AD_BOOST_RP,
      boostMs: session.boostDurationMs,
      ticketId: session.ticketId,
    },
  ];

  return withProgress(save, next, events, now);
}
