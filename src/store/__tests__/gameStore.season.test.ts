/**
 * Store-level season wiring: points per transition, goal/tier claims,
 * rollover at load, day roll and season screen, and offline interplay.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localDateKey } from '../../game/calendar';
import {
  SEASON_ACTION_POINTS,
  createSeasonState,
  seasonEndMs,
  seasonIndexForDay,
  seasonStartMs,
} from '../../game/season';
import { serializeSave } from '../../game/save';
import type { GameEvent, SaveV1 } from '../../game/types';
import type { SaveStorage } from '../saveStorage';
import { makeSave, memoryStorage, type DeepPartialSave } from '../../test/fixtures';
import { createGameStore, type GameStore, type GameStoreDeps } from '../gameStore';

// --- Harness --------------------------------------------------------------

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
let clock = NOW;

beforeEach(() => {
  clock = NOW;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
});

interface StoreOptions {
  storage?: SaveStorage;
}

function createStore(options: StoreOptions = {}): GameStore {
  const deps: GameStoreDeps = {
    now: () => clock,
    makeSeed: () => 777,
    prefersReducedMotion: () => false,
  };
  if (options.storage !== undefined) deps.storage = options.storage;
  return createGameStore(deps);
}

function seedStore(overrides: DeepPartialSave = {}): {
  store: GameStore;
  mem: ReturnType<typeof memoryStorage>;
} {
  const mem = memoryStorage(serializeSave(makeSave(clock, overrides)));
  return { store: createStore({ storage: mem.storage }), mem };
}

function collectEvents(store: GameStore): GameEvent[] {
  const events: GameEvent[] = [];
  store.subscribeEvents((event) => events.push(event));
  return events;
}

function storedSave(mem: ReturnType<typeof memoryStorage>): SaveV1 {
  const raw = mem.raw();
  if (raw === null) throw new Error('storage is empty');
  return JSON.parse(raw) as SaveV1;
}

function seasonLedger(save: SaveV1): SaveV1['rp']['entries'] {
  return save.rp.entries.filter((entry) => entry.source.startsWith('Season '));
}

function sprintRun(store: GameStore) {
  return store.getSnapshot().runtime.sprint;
}

/**
 * Plays a full three-round Sprint to a win through the real store actions:
 * one tap per 100ms step (10/s), Max buys on the cheap tiers, and a time jump
 * to the round expiry once the quota is earned.
 */
function playWinningSprint(store: GameStore): void {
  store.startSprint(clock);
  store.beginSprintRound(clock);

  for (let step = 0; step < 1800; step += 1) {
    const run = sprintRun(store);
    if (run === null) throw new Error('Sprint run disappeared');
    if (run.phase === 'won') return;
    if (run.phase === 'lost') throw new Error('Sprint was lost while playing to win');
    if (run.phase === 'round_clear') {
      store.startNextSprintRound(clock);
      continue;
    }
    if (run.phase === 'round_intro') {
      store.beginSprintRound(clock);
      continue;
    }
    if (run.phase !== 'playing') throw new Error(`Unexpected Sprint phase ${run.phase}`);

    clock += 100;
    store.tapSprint(clock);
    for (let tier = 0; tier < 4; tier += 1) store.buySprint(tier, 'max', clock);

    const after = sprintRun(store);
    if (after !== null && after.phase === 'playing' && after.round.earned >= after.round.quota) {
      clock += Math.max(0, after.timeRemainingMs);
      store.tick(clock);
    }
  }
  throw new Error('Sprint did not finish within the step budget');
}

/** Clears only round 1 of a fresh run, stopping at the `round_clear` screen. */
function clearFirstSprintRound(store: GameStore): void {
  store.startSprint(clock);
  store.beginSprintRound(clock);

  for (let step = 0; step < 1800; step += 1) {
    const run = sprintRun(store);
    if (run === null) throw new Error('Sprint run disappeared');
    if (run.phase === 'round_clear') return;
    if (run.phase !== 'playing') throw new Error(`Unexpected Sprint phase ${run.phase}`);

    clock += 100;
    store.tapSprint(clock);
    for (let tier = 0; tier < 4; tier += 1) store.buySprint(tier, 'max', clock);

    const after = sprintRun(store);
    if (after !== null && after.phase === 'playing' && after.round.earned >= after.round.quota) {
      clock += Math.max(0, after.timeRemainingMs);
      store.tick(clock);
    }
  }
  throw new Error('Sprint round did not clear within the step budget');
}

// --- Points per transition ------------------------------------------------

describe('season points per transition', () => {
  it('awards +5 and the counter once for a daily goal claim', () => {
    const { store } = seedStore({ daily: { counters: { taps: 10 } } });
    const before = store.getSnapshot().save;

    store.claimGoal('taps', clock);

    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(SEASON_ACTION_POINTS.daily_goal);
    expect(after.season.counters.dailyGoals).toBe(1);
    expect(after.rp.entries).toHaveLength(1);
    expect(after.rp.entries[0]).toMatchObject({
      type: 'engagement',
      amount: 5,
      source: `daily-goal:${localDateKey(clock)}:taps`,
    });
    expect(after.economy).toEqual(before.economy);

    // A duplicate claim changes nothing.
    store.claimGoal('taps', clock);
    const repeated = store.getSnapshot().save;
    expect(repeated.season).toEqual(after.season);
    expect(repeated.rp.entries).toEqual(after.rp.entries);
  });

  it('awards +10 once for a streak claim', () => {
    const { store } = seedStore();

    store.claimStreak(clock);
    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(SEASON_ACTION_POINTS.daily_streak);
    expect(after.season.counters.dailyGoals).toBe(0);
    expect(after.rp.entries).toHaveLength(1);
    expect(after.rp.entries[0]).toMatchObject({
      type: 'engagement',
      source: `streak:${localDateKey(clock)}`,
    });
    expect(after.rp.entries[0]?.amount).toBeGreaterThan(0);

    store.claimStreak(clock);
    const repeated = store.getSnapshot().save;
    expect(repeated.season).toEqual(after.season);
    expect(repeated.rp.entries).toEqual(after.rp.entries);
  });

  it('awards +15 and the counter once for an achievement claim', () => {
    const { store } = seedStore({ sprint: { wins: 1 } });

    store.claimAchievement('sprint-first-win', clock);
    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(SEASON_ACTION_POINTS.achievement_claim);
    expect(after.season.counters.achievements).toBe(1);
    expect(after.rp.entries).toHaveLength(1);
    expect(after.rp.entries[0]).toMatchObject({
      type: 'achievement',
      amount: 20,
      source: 'achievement:sprint-first-win',
    });

    store.claimAchievement('sprint-first-win', clock);
    const repeated = store.getSnapshot().save;
    expect(repeated.season).toEqual(after.season);
    expect(repeated.rp.entries).toEqual(after.rp.entries);
  });

  it('awards +25 and the counter once for a relocation', () => {
    const { store } = seedStore({ economy: { cityLifetimeCoins: 20_000_000_000 } });

    store.openRelocation(clock);
    store.confirmRelocation(clock);
    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(SEASON_ACTION_POINTS.relocation);
    expect(after.season.counters.relocations).toBe(1);
    expect(after.economy.relocationCount).toBe(1);
    expect(after.rp.entries).toHaveLength(0);

    // Not ready again after relocating: a second confirm is a no-op.
    store.openRelocation(clock);
    store.confirmRelocation(clock);
    const repeated = store.getSnapshot().save;
    expect(repeated.season).toEqual(after.season);
    expect(repeated.rp.entries).toEqual(after.rp.entries);
  });

  it('does not award season points for staff set claims or taps', () => {
    const { store } = seedStore({ staff: { unlockedIds: ['cashier', 'baker', 'packer'] } });

    store.claimStaffSet('street-crew', clock);
    store.tapMain(clock);

    const save = store.getSnapshot().save;
    expect(save.season.points).toBe(0);
    expect(save.rp.entries).toHaveLength(1);
    expect(save.rp.entries[0]).toMatchObject({
      type: 'engagement',
      amount: 25,
      source: 'staff-set:street-crew',
    });
  });
});

// --- Sprint ---------------------------------------------------------------

describe('season points from Hustle Sprint', () => {
  it('awards +10 per cleared round and +30 once for a win', () => {
    const { store } = seedStore();
    const events = collectEvents(store);

    playWinningSprint(store);

    const save = store.getSnapshot().save;
    expect(save.season.points).toBe(
      2 * SEASON_ACTION_POINTS.sprint_round_clear + SEASON_ACTION_POINTS.sprint_win,
    );
    expect(save.season.points).toBe(50);
    expect(save.season.counters.sprintRounds).toBe(2);
    expect(save.rp.entries).toHaveLength(0);
    expect(seasonLedger(save)).toHaveLength(0);
    expect(events.filter((event) => event.type === 'sprintWin')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'sprintRoundClear')).toHaveLength(2);
  });

  it('awards +10 for a round-1 clear and +40 more when the same run is won', () => {
    const { store } = seedStore();
    const events = collectEvents(store);

    clearFirstSprintRound(store);

    const cleared = store.getSnapshot().save;
    expect(cleared.sprint.wins).toBe(0);
    expect(cleared.season.points).toBe(SEASON_ACTION_POINTS.sprint_round_clear);
    expect(cleared.season.points).toBe(10);
    expect(cleared.season.counters.sprintRounds).toBe(1);
    expect(events.filter((event) => event.type === 'sprintRoundClear')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'sprintWin')).toHaveLength(0);

    playWinningSprint(store);

    const won = store.getSnapshot().save;
    expect(won.season.points).toBe(50);
    expect(won.season.counters.sprintRounds).toBe(2);
    expect(won.rp.entries).toHaveLength(0);
    expect(events.filter((event) => event.type === 'sprintWin')).toHaveLength(1);
  });
});

// --- Season claims via the store ------------------------------------------

describe('season goal and tier claims', () => {
  it('claims an active goal once with RP, bonus points, toast and autosave', () => {
    const i = seasonIndexForDay(clock);
    const { store, mem } = seedStore({
      season: { ...createSeasonState(i), points: 25, counters: { dailyGoals: 5 } },
    });
    store.setTab('more');
    store.openMoreView('season', clock);
    expect(store.getSnapshot().runtime.moreView).toBe('season');
    expect(mem.writes).toHaveLength(0);

    const events = collectEvents(store);
    const notifiedSaves: SaveV1[] = [];
    store.subscribe(() => notifiedSaves.push(store.getSnapshot().save));

    store.claimSeasonGoal('daily_goals', clock);

    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(50);
    expect(after.season.claimedGoalIds).toEqual(['daily_goals']);
    expect(after.rp.entries).toEqual([
      {
        id: 1,
        at: clock,
        type: 'engagement',
        amount: 10,
        source: `Season ${String(i + 1)} goal daily_goals`,
      },
    ]);
    expect(events).toEqual([
      { type: 'seasonGoalClaimed', goalId: 'daily_goals', rp: 10, bonusPoints: 25 },
    ]);
    expect(store.getSnapshot().runtime.toasts.at(-1)).toMatchObject({
      message: 'Season goal claimed: +10 Preview RP, +25 season points',
      tone: 'success',
    });
    // Autosave scheduled (not yet written until the timer fires).
    expect(mem.writes).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(serializeSave(store.getSnapshot().save));

    // A second identical claim changes no state, event or RP. Only the
    // prescribed internal tick notification fires, with the same save object.
    const beforeRepeat = store.getSnapshot();
    notifiedSaves.length = 0;
    store.claimSeasonGoal('daily_goals', clock);
    const repeated = store.getSnapshot();
    expect(repeated.save).toBe(beforeRepeat.save);
    expect(notifiedSaves).toEqual([beforeRepeat.save]);
    expect(repeated.save.season).toEqual(after.season);
    expect(repeated.save.rp.entries).toEqual(after.rp.entries);
    expect(events).toHaveLength(1);
    expect(mem.writes).toHaveLength(1);

    // Unmet goals are also no-ops.
    notifiedSaves.length = 0;
    store.claimSeasonGoal('sprint_rounds', clock);
    expect(store.getSnapshot().save).toBe(beforeRepeat.save);
    expect(notifiedSaves).toEqual([beforeRepeat.save]);
    expect(events).toHaveLength(1);
  });

  it('ignores an inactive goal claim with no state change or event', () => {
    const i = seasonIndexForDay(clock);
    // relocations is inactive in season 0 (rotation: daily_goals, sprint_rounds, achievements).
    const { store } = seedStore({
      season: { ...createSeasonState(i), points: 25, counters: { dailyGoals: 5 } },
    });
    const events = collectEvents(store);
    const before = store.getSnapshot().save;
    store.claimSeasonGoal('relocations', clock);
    expect(store.getSnapshot().save).toBe(before);
    expect(events).toHaveLength(0);
  });

  it('claims a reached tier once with RP, toast and autosave', () => {
    const i = seasonIndexForDay(clock);
    const { store, mem } = seedStore({
      season: { ...createSeasonState(i), points: 20 },
    });
    store.setTab('more');
    store.openMoreView('season', clock);

    const events = collectEvents(store);
    const notifiedSaves: SaveV1[] = [];
    store.subscribe(() => notifiedSaves.push(store.getSnapshot().save));

    store.claimSeasonTier('tier_20', clock);

    const after = store.getSnapshot().save;
    expect(after.season.points).toBe(20);
    expect(after.season.claimedTierIds).toEqual(['tier_20']);
    expect(after.rp.entries).toEqual([
      {
        id: 1,
        at: clock,
        type: 'engagement',
        amount: 5,
        source: `Season ${String(i + 1)} tier tier_20`,
      },
    ]);
    expect(events).toEqual([{ type: 'seasonTierClaimed', tierId: 'tier_20', rp: 5 }]);
    expect(store.getSnapshot().runtime.toasts.at(-1)).toMatchObject({
      message: 'Season reward claimed: +5 Preview RP',
      tone: 'success',
    });
    expect(mem.writes).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(serializeSave(store.getSnapshot().save));

    // Second call changes nothing; only the internal tick notification fires.
    const persisted = store.getSnapshot().save;
    notifiedSaves.length = 0;
    store.claimSeasonTier('tier_20', clock);
    const repeated = store.getSnapshot();
    expect(repeated.save).toBe(persisted);
    expect(notifiedSaves).toEqual([persisted]);
    expect(repeated.save.season).toEqual(after.season);
    expect(repeated.save.rp.entries).toEqual(after.rp.entries);
    expect(events).toHaveLength(1);
  });

  it('ignores an unreached tier claim with no state change or event', () => {
    const i = seasonIndexForDay(clock);
    const { store } = seedStore({ season: { ...createSeasonState(i), points: 10 } });
    const events = collectEvents(store);
    const before = store.getSnapshot().save;

    store.claimSeasonTier('tier_20', clock);

    expect(store.getSnapshot().save).toBe(before);
    expect(events).toHaveLength(0);
  });
});

// --- Rollover at load -----------------------------------------------------

describe('season rollover at load', () => {
  it('rolls immediately and persists when there is no pending offline haul', () => {
    clock = seasonStartMs(3) + 60_000;
    const seeded = makeSave(clock, {
      season: { ...createSeasonState(2), points: 100_000 },
    });
    const mem = memoryStorage(serializeSave(seeded));

    const store = createStore({ storage: mem.storage });
    const snap = store.getSnapshot();

    expect(snap.save.season.seasonIndex).toBe(3);
    expect(snap.save.season.history).toEqual([
      { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
    ]);
    expect(snap.save.rp.entries).toHaveLength(1);
    expect(snap.save.rp.entries).toEqual([
      { id: 1, at: clock, type: 'engagement', amount: 100, source: 'Season 3 rank #1' },
    ]);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(serializeSave(snap.save));
    expect(snap.runtime.toasts.some((toast) => toast.message === 'Season 3 ended — rank #1: +100 Preview RP' && toast.tone === 'info')).toBe(true);

    // Reloading from the rewritten storage does not pay again.
    const second = createStore({ storage: mem.storage });
    const reloaded = second.getSnapshot().save;
    expect(reloaded.season.history).toHaveLength(1);
    expect(seasonLedger(reloaded)).toHaveLength(1);
    expect(reloaded.rp.entries).toHaveLength(1);
    expect(reloaded.season.seasonIndex).toBe(3);
  });

  it('rolls in memory but waits to persist until a pending offline haul is collected', () => {
    clock = seasonStartMs(3) + 60_000;
    const departure = makeSave(clock - 7_200_000, {
      season: { ...createSeasonState(2), points: 100_000 },
      economy: { levels: [1, 0, 0, 0, 0, 0] },
    });
    const rawDeparture = serializeSave(departure);
    const mem = memoryStorage(rawDeparture);

    const store = createStore({ storage: mem.storage });
    const snap = store.getSnapshot();

    expect(snap.runtime.pendingOffline).not.toBeNull();
    expect(snap.runtime.modal?.kind).toBe('offline');
    expect(snap.save.season.seasonIndex).toBe(3);
    expect(snap.save.season.history).toEqual([
      { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
    ]);
    expect(seasonLedger(snap.save)).toHaveLength(1);
    expect(snap.save.rp.entries).toHaveLength(1);
    // Nothing is written while the haul is pending; storage is still season 2.
    expect(mem.writes).toHaveLength(0);
    expect(mem.raw()).toBe(rawDeparture);
    expect(storedSave(mem).season.seasonIndex).toBe(2);
    expect(seasonLedger(storedSave(mem))).toHaveLength(0);

    store.collectOffline(clock);

    expect(mem.writes).toHaveLength(1);
    const stored = storedSave(mem);
    expect(stored.season.seasonIndex).toBe(3);
    expect(stored.season.history).toEqual([
      { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
    ]);
    expect(seasonLedger(stored)).toHaveLength(1);
    expect(stored.economy.coins).toBeGreaterThan(0);

    // A second store from the same storage pays nothing more.
    const reloaded = createStore({ storage: mem.storage });
    expect(reloaded.getSnapshot().save.season.history).toHaveLength(1);
    expect(seasonLedger(reloaded.getSnapshot().save)).toHaveLength(1);
  });
});

// --- Rollover in tick -----------------------------------------------------

describe('season rollover in tick', () => {
  it('rolls at the boundary, emits one seasonRolled event, and persists on flush', () => {
    clock = seasonEndMs(2) - 1000;
    const { store, mem } = seedStore({
      season: { ...createSeasonState(2), points: 100_000 },
    });
    const events = collectEvents(store);
    expect(store.getSnapshot().save.season.seasonIndex).toBe(2);

    clock = seasonEndMs(2) + 1000;
    store.tick(clock);

    const after = store.getSnapshot().save;
    expect(after.season.seasonIndex).toBe(3);
    expect(after.season.history).toEqual([
      { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
    ]);
    expect(after.rp.entries).toHaveLength(1);
    expect(after.rp.entries[0]).toMatchObject({
      type: 'engagement',
      amount: 100,
      source: 'Season 3 rank #1',
      at: clock,
    });
    const rolled = events.filter((event) => event.type === 'seasonRolled');
    expect(rolled).toEqual([
      {
        type: 'seasonRolled',
        seasonIndex: 3,
        previous: { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
      },
    ]);
    expect(
      store.getSnapshot().runtime.toasts.some(
        (toast) => toast.message === 'Season 3 ended — rank #1: +100 Preview RP',
      ),
    ).toBe(true);

    // A second tick changes nothing.
    store.tick(clock);
    expect(store.getSnapshot().save.season).toEqual(after.season);
    expect(store.getSnapshot().save.rp.entries).toEqual(after.rp.entries);
    expect(events.filter((event) => event.type === 'seasonRolled')).toHaveLength(1);

    expect(store.flushSave(clock)).toBe(true);
    const stored = storedSave(mem);
    expect(stored.season.seasonIndex).toBe(3);
    expect(stored.season.history).toHaveLength(1);
    expect(seasonLedger(stored)).toHaveLength(1);
  });

  it('rolls in memory while a pending offline haul is held, persisting only on collection', () => {
    clock = seasonEndMs(2) - 120_000;
    const departure = makeSave(clock - 7_200_000, {
      season: { ...createSeasonState(2), points: 100_000 },
      economy: { levels: [1, 0, 0, 0, 0, 0] },
    });
    const rawDeparture = serializeSave(departure);
    const mem = memoryStorage(rawDeparture);
    const store = createStore({ storage: mem.storage });
    expect(store.getSnapshot().runtime.pendingOffline).not.toBeNull();
    expect(store.getSnapshot().save.season.seasonIndex).toBe(2);
    const events = collectEvents(store);

    clock = seasonStartMs(3) + 1000;
    store.tick(clock);

    const rolled = store.getSnapshot().save;
    expect(rolled.season.seasonIndex).toBe(3);
    expect(rolled.season.history).toHaveLength(1);
    expect(seasonLedger(rolled)).toHaveLength(1);
    expect(events.filter((event) => event.type === 'seasonRolled')).toHaveLength(1);
    // Still frozen on disk until collection.
    expect(mem.writes).toHaveLength(0);
    expect(mem.raw()).toBe(rawDeparture);
    expect(storedSave(mem).season.seasonIndex).toBe(2);
    expect(seasonLedger(storedSave(mem))).toHaveLength(0);

    store.collectOffline(clock);

    expect(mem.writes).toHaveLength(1);
    const stored = storedSave(mem);
    expect(stored.season.seasonIndex).toBe(3);
    expect(stored.season.history).toHaveLength(1);
    expect(seasonLedger(stored)).toHaveLength(1);

    // Reloading from storage pays no second reward.
    const reloaded = createStore({ storage: mem.storage });
    expect(reloaded.getSnapshot().save.season.seasonIndex).toBe(3);
    expect(reloaded.getSnapshot().save.season.history).toHaveLength(1);
    expect(seasonLedger(reloaded.getSnapshot().save)).toHaveLength(1);
  });

  it('never rolls a season forward when the clock is behind the stored season', () => {
    clock = seasonStartMs(2) + 60_000;
    const h = { seasonIndex: 5, points: 50, rank: 4, rewardRp: 20 };
    const { store } = seedStore({
      season: { ...createSeasonState(6), points: 10, history: [h] },
    });

    store.tick(clock + 1000);

    const save = store.getSnapshot().save;
    expect(save.season.seasonIndex).toBe(6);
    expect(save.season.history).toEqual([h]);
    expect(save.rp.entries).toHaveLength(0);
  });
});

// --- Rollover from the season screen --------------------------------------

describe('season rollover from openMoreView', () => {
  it('rolls over once when opening the season screen across a boundary', () => {
    clock = seasonEndMs(2) - 1000;
    const { store, mem } = seedStore({
      season: { ...createSeasonState(2), points: 100_000 },
    });
    store.setTab('more');
    const events = collectEvents(store);
    expect(store.getSnapshot().save.season.seasonIndex).toBe(2);

    clock = seasonStartMs(3) + 1000;
    store.openMoreView('season');

    const snap = store.getSnapshot();
    expect(snap.runtime.moreView).toBe('season');
    expect(snap.save.season.seasonIndex).toBe(3);
    expect(snap.save.season.history).toEqual([
      { seasonIndex: 2, points: 100_000, rank: 1, rewardRp: 100 },
    ]);
    expect(seasonLedger(snap.save)).toHaveLength(1);
    expect(events.filter((event) => event.type === 'seasonRolled')).toHaveLength(1);
    expect(mem.writes).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(serializeSave(store.getSnapshot().save));

    store.openMoreView('story');
    clock = seasonStartMs(3) + 60_000;
    store.openMoreView('season');

    const again = store.getSnapshot();
    expect(again.runtime.moreView).toBe('season');
    expect(again.save.season.seasonIndex).toBe(3);
    expect(again.save.season.history).toHaveLength(1);
    expect(seasonLedger(again.save)).toHaveLength(1);
    expect(events.filter((event) => event.type === 'seasonRolled')).toHaveLength(1);
  });
});
