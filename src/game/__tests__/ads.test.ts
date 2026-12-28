import { describe, expect, it } from 'vitest';
import { CONSTANTS } from '../config';
import {
  adAvailability,
  adDailyCap,
  adUnavailableMessage,
  cancelAd,
  completeAdReward,
  createAdSession,
} from '../ads';
import { rpBalance } from '../rp';
import type { AdSession, SaveV1 } from '../types';
import { makeSave, type DeepPartialSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 5, 12, 0, 0).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const BOOST = 15 * MINUTE;
const BOOST_WITH_PERFORMER = 25 * MINUTE;
const COOLDOWN = 5 * MINUTE;
const DAY = 24 * HOUR;

/** A save with the Performer already unlocked (70-minute ad boost). */
function withPerformer(overrides: DeepPartialSave = {}): SaveV1 {
  return makeSave(NOW, { ...overrides, staff: { unlockedIds: ['performer'] } });
}

/** Starts an eligible session or fails the test loudly. */
function startedSession(save: SaveV1, ticketId = 'ticket-1'): AdSession {
  const created = createAdSession(save, ticketId, NOW, { adActive: false });
  if (!created.session) throw new Error('expected an eligible ad session');
  return created.session;
}

describe('adDailyCap', () => {
  it('is 8 before any relocation and 20 after one', () => {
    expect(adDailyCap(makeSave(NOW))).toBe(8);
    expect(adDailyCap(makeSave(NOW, { economy: { relocationCount: 1 } }))).toBe(20);
    expect(adDailyCap(makeSave(NOW, { economy: { relocationCount: 5 } }))).toBe(20);
  });
});

describe('adAvailability', () => {
  it('is eligible on a fresh save', () => {
    expect(adAvailability(makeSave(NOW), { adActive: false })).toEqual({
      eligible: true,
      reason: null,
    });
  });

  it('caps at 8 ads per day before relocation and 20 after', () => {
    const at = (overrides: DeepPartialSave) => adAvailability(makeSave(NOW, overrides), { adActive: false });

    expect(at({ ads: { watchedToday: 7 } }).eligible).toBe(true);
    expect(at({ ads: { watchedToday: 8 } }).reason).toBe('daily_cap');
    expect(at({ economy: { relocationCount: 1 }, ads: { watchedToday: 19 } }).eligible).toBe(true);
    expect(at({ economy: { relocationCount: 1 }, ads: { watchedToday: 20 } }).reason).toBe('daily_cap');
  });

  it('requires the boost to fit within the 3h cap', () => {
    const almostFull = { boost: { remainingMs: CONSTANTS.BOOST_CAP_MS - BOOST } };

    // A 15-minute ad fits exactly without the Performer, but 25 minutes does not.
    expect(adAvailability(makeSave(NOW, almostFull), { adActive: false }).eligible).toBe(true);
    expect(adAvailability(withPerformer(almostFull), { adActive: false })).toEqual({
      eligible: false,
      reason: 'storage_full',
    });

    // 25-minute ad: exact fit is eligible, one millisecond over is full.
    const performerAt = (remainingMs: number) =>
      adAvailability(withPerformer({ boost: { remainingMs } }), { adActive: false });
    expect(performerAt(CONSTANTS.BOOST_CAP_MS - BOOST_WITH_PERFORMER).eligible).toBe(true);
    expect(performerAt(CONSTANTS.BOOST_CAP_MS - BOOST_WITH_PERFORMER + 1).reason).toBe('storage_full');
  });

  it('reports the cooldown remaining and is eligible at zero', () => {
    expect(adAvailability(makeSave(NOW, { boost: { cooldownMs: 20_000 } }), { adActive: false })).toEqual({
      eligible: false,
      reason: 'cooldown',
      remainingMs: 20_000,
    });
    expect(adAvailability(makeSave(NOW, { boost: { cooldownMs: 0 } }), { adActive: false })).toEqual({
      eligible: true,
      reason: null,
    });
  });

  it('applies precedence ad_active > daily_cap > storage_full > cooldown', () => {
    const allBlocked = makeSave(NOW, {
      ads: { watchedToday: 8 },
      boost: { remainingMs: CONSTANTS.BOOST_CAP_MS, cooldownMs: 5_000 },
    });

    expect(adAvailability(allBlocked, { adActive: true }).reason).toBe('ad_active');
    expect(adAvailability(allBlocked, { adActive: false }).reason).toBe('daily_cap');

    const storageAndCooldown = makeSave(NOW, {
      boost: { remainingMs: CONSTANTS.BOOST_CAP_MS, cooldownMs: 5_000 },
    });
    expect(adAvailability(storageAndCooldown, { adActive: false }).reason).toBe('storage_full');

    expect(
      adAvailability(makeSave(NOW, { boost: { cooldownMs: 5_000 } }), { adActive: false }).reason,
    ).toBe('cooldown');
  });
});

describe('adUnavailableMessage', () => {
  it('returns the exact copy for each reason', () => {
    expect(adUnavailableMessage('ad_active')).toBe('Another simulated ad is already playing');
    expect(adUnavailableMessage('daily_cap')).toBe('Daily ad limit reached');
    expect(adUnavailableMessage('storage_full')).toBe('Boost storage full');
    expect(adUnavailableMessage('cooldown', 20_000)).toBe('Cooldown: 20s');
    expect(adUnavailableMessage('cooldown', 20_001)).toBe('Cooldown: 21s');
    expect(adUnavailableMessage('cooldown', 1_500)).toBe('Cooldown: 2s');
  });
});

describe('createAdSession', () => {
  it('returns an eligible session with the current boost duration', () => {
    const created = createAdSession(makeSave(NOW), 'ticket-1', NOW, { adActive: false });

    expect(created.ok).toBe(true);
    expect(created.availability).toEqual({ eligible: true, reason: null });
    expect(created.session).toEqual({ ticketId: 'ticket-1', boostDurationMs: BOOST, startedAt: NOW });
  });

  it('uses 25 minutes when the Performer is already unlocked', () => {
    const created = createAdSession(withPerformer(), 'ticket-2', NOW, { adActive: false });
    expect(created.session?.boostDurationMs).toBe(BOOST_WITH_PERFORMER);
  });

  it('returns no session when an ad is already active', () => {
    const created = createAdSession(makeSave(NOW), 'ticket-1', NOW, { adActive: true });

    expect(created.ok).toBe(false);
    expect(created.session).toBeUndefined();
    expect(created.availability.reason).toBe('ad_active');
  });

  it('snapshots the duration at start, so the unlocking ad still grants 15 minutes', () => {
    const before = makeSave(NOW, { economy: { counters: { adsWatched: 2 } } });
    const session = startedSession(before);
    expect(session.boostDurationMs).toBe(BOOST);

    const completed = completeAdReward(before, session, NOW);
    expect(completed.state.staff.unlockedIds).toContain('performer');

    const afterCooldown: SaveV1 = {
      ...completed.state,
      boost: { ...completed.state.boost, cooldownMs: 0 },
    };
    expect(startedSession(afterCooldown).boostDurationMs).toBe(BOOST_WITH_PERFORMER);
  });
});

describe('completeAdReward', () => {
  it('grants RP, boost, cooldown and counters without touching coins', () => {
    const save = makeSave(NOW, { economy: { coins: 250 } });
    const session = startedSession(save);
    const result = completeAdReward(save, session, NOW);

    expect(result.state.economy.coins).toBe(250);
    expect(result.state.boost).toEqual({ remainingMs: BOOST, cooldownMs: COOLDOWN });
    expect(rpBalance(result.state)).toBe(10);
    expect(result.state.rp.entries).toEqual([
      { id: 1, at: NOW, type: 'ad', amount: 10, source: 'ad:ticket-1' },
    ]);
    expect(result.state.ads.watchedToday).toBe(1);
    expect(result.state.economy.counters.adsWatched).toBe(1);
    expect(result.state.daily.counters.adsWatched).toBe(1);
    expect(result.events).toEqual([
      { type: 'adRewarded', rp: 10, boostMs: BOOST, ticketId: 'ticket-1' },
    ]);

    // The input save is never mutated.
    expect(save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(save.rp.entries).toHaveLength(0);
  });

  it('unlocks the Performer on the third lifetime ad and emits both events in order', () => {
    const save = makeSave(NOW, { economy: { counters: { adsWatched: 2 } } });
    const session = startedSession(save);
    const result = completeAdReward(save, session, NOW);

    expect(result.state.staff.unlockedIds).toEqual(['performer']);
    expect(result.events).toEqual([
      { type: 'adRewarded', rp: 10, boostMs: BOOST, ticketId: 'ticket-1' },
      { type: 'staffUnlocked', staffId: 'performer' },
    ]);
  });

  it('does not roll the calendar day keys', () => {
    const save = makeSave(NOW);
    const session = startedSession(save);
    const result = completeAdReward(save, session, NOW + 2 * DAY);

    expect(result.state.ads.dayKey).toBe(save.ads.dayKey);
    expect(result.state.daily.dayKey).toBe(save.daily.dayKey);
  });
});

describe('cancelAd', () => {
  it('only cancels the matching ticket', () => {
    const session = startedSession(makeSave(NOW));

    expect(cancelAd(session, 'other')).toEqual({ cancelled: false, events: [] });
    expect(cancelAd(session, 'ticket-1')).toEqual({
      cancelled: true,
      events: [{ type: 'adCancelled', ticketId: 'ticket-1' }],
    });
  });

  it('never mutates the save or grants rewards', () => {
    const save = makeSave(NOW);
    const session = startedSession(save);

    cancelAd(session, 'ticket-1');

    expect(save).toEqual(makeSave(NOW));
  });
});
