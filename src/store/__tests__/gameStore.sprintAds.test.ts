/**
 * Store-level Hustle Sprint actions, simulated-ad ticket flow and visibility.
 *
 * Every Sprint/ad runtime state is reached through the public store actions
 * (no private hooks); ads use controllable deferred providers and the Sprint
 * win uses a deterministic action loop.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SimulatedAdProvider } from '../../ads/SimulatedAdProvider';
import type { AdOutcome, AdRequest, RewardAdProvider } from '../../ads/RewardAdProvider';
import { localDateKey } from '../../game/calendar';
import { CONSTANTS } from '../../game/config';
import { serializeSave } from '../../game/save';
import type { GameEvent, GameSnapshot, RuntimeState, SaveV1 } from '../../game/types';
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
  adProvider?: RewardAdProvider;
  autosaveMs?: number;
}

function createStore(options: StoreOptions = {}): GameStore {
  const deps: GameStoreDeps = {
    now: () => clock,
    makeSeed: () => 777,
    prefersReducedMotion: () => false,
  };
  if (options.storage !== undefined) deps.storage = options.storage;
  if (options.adProvider !== undefined) deps.adProvider = options.adProvider;
  if (options.autosaveMs !== undefined) deps.autosaveMs = options.autosaveMs;
  return createGameStore(deps);
}

function seedStore(
  overrides: DeepPartialSave = {},
  options: Omit<StoreOptions, 'storage'> = {},
): { store: GameStore; mem: ReturnType<typeof memoryStorage> } {
  const mem = memoryStorage(serializeSave(makeSave(clock, overrides)));
  return { store: createStore({ ...options, storage: mem.storage }), mem };
}

function collectEvents(store: GameStore): GameEvent[] {
  const events: GameEvent[] = [];
  store.subscribeEvents((event) => events.push(event));
  return events;
}

function sprintRun(store: GameStore) {
  return store.getSnapshot().runtime.sprint;
}

function countdowns(events: readonly GameEvent[]): number[] {
  return events
    .filter(
      (event): event is Extract<GameEvent, { type: 'sprintCountdown' }> =>
        event.type === 'sprintCountdown',
    )
    .map((event) => event.seconds);
}

/** Persistent Sprint records plus the daily Sprint counters. */
function sprintRecords(save: SaveV1): unknown {
  return {
    sprint: save.sprint,
    sprintRounds: save.daily.counters.sprintRounds,
    sprintWins: save.daily.counters.sprintWins,
  };
}

/** Seed a runtime state that only a guard branch needs (decision-table checks). */
function forceRuntime(store: GameStore, patch: Partial<RuntimeState>): void {
  const internal = store as unknown as { runtime: RuntimeState; snapshot: GameSnapshot };
  internal.runtime = { ...internal.runtime, ...patch };
  internal.snapshot = { save: internal.snapshot.save, runtime: internal.runtime };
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

// --- Deferred ad provider -------------------------------------------------

interface DeferredAd {
  resolve: (outcome: AdOutcome) => void;
  reject: (error?: unknown) => void;
}

interface FakeAdProviderHandle {
  provider: RewardAdProvider;
  requests: AdRequest[];
  pending: DeferredAd[];
}

function deferredAdProvider(): FakeAdProviderHandle {
  const requests: AdRequest[] = [];
  const pending: DeferredAd[] = [];
  const provider: RewardAdProvider = {
    playAd(request: AdRequest): Promise<AdOutcome> {
      requests.push(request);
      return new Promise<AdOutcome>((resolve, reject) => {
        pending.push({ resolve, reject });
      });
    },
  };
  return { provider, requests, pending };
}

function resolveNextAd(handle: FakeAdProviderHandle, outcome: AdOutcome): void {
  const next = handle.pending.shift();
  if (next === undefined) throw new Error('No pending ad');
  next.resolve(outcome);
}

function rejectNextAd(handle: FakeAdProviderHandle): void {
  const next = handle.pending.shift();
  if (next === undefined) throw new Error('No pending ad');
  next.reject(new Error('ad failed'));
}

/** Let queued promise continuations (the store's ad handlers) run. */
async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

// --- Sprint: lifecycle ----------------------------------------------------

describe('Sprint lifecycle', () => {
  it('starts a run at the persistent stage and only from a clean runtime', async () => {
    const { store } = seedStore({ sprint: { stage: 3 } });
    const rawSave = serializeSave(store.getSnapshot().save);

    store.startSprint(clock);
    const run = sprintRun(store);
    expect(run).toMatchObject({
      stage: 3,
      roundIndex: 0,
      phase: 'round_intro',
      timeRemainingMs: CONSTANTS.SPRINT_ROUND_MS,
    });
    expect(store.getSnapshot().runtime.tab).toBe('sprint');
    expect(serializeSave(store.getSnapshot().save)).toBe(rawSave);

    store.startSprint(clock); // a run already exists
    expect(sprintRun(store)).toBe(run);

    store.beginSprintRound(clock);
    expect(sprintRun(store)?.phase).toBe('playing');
    store.beginSprintRound(clock); // not in the intro any more
    expect(sprintRun(store)?.phase).toBe('playing');

    // A modal blocks the start.
    const modalStore = createStore({ storage: memoryStorage().storage });
    modalStore.startSprint(clock);
    expect(sprintRun(modalStore)).toBeNull();

    // An ad session blocks the start.
    const ad = deferredAdProvider();
    const { store: adStore } = seedStore({}, { adProvider: ad.provider });
    adStore.watchAd(clock);
    adStore.startSprint(clock);
    expect(sprintRun(adStore)).toBeNull();
    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();
  });

  it('counts the Sprint timer in real time while the main world keeps its simSpeed', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    store.setSimSpeed(100);
    store.startSprint(clock);

    // Round intro: the Sprint timer is frozen, the main world is not.
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)?.timeRemainingMs).toBe(CONSTANTS.SPRINT_ROUND_MS);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(50);

    store.beginSprintRound(clock);
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)?.timeRemainingMs).toBe(CONSTANTS.SPRINT_ROUND_MS - 1000);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(100);

    // Paused: only the Sprint timer freezes.
    store.sprintPause(clock);
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)?.timeRemainingMs).toBe(CONSTANTS.SPRINT_ROUND_MS - 1000);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(150);
  });

  it('ignores every non-Sprint action while a run is active', () => {
    const { store, mem } = seedStore({ economy: { coins: 500 } });
    store.startSprint(clock);
    store.beginSprintRound(clock);
    const before = store.getSnapshot();
    const writes = mem.writes.length;
    const events = collectEvents(store);

    store.tapMain(clock);
    store.buy(0, 1, clock);
    store.openRelocation(clock);
    store.confirmRelocation(clock);
    store.openNewGame(clock);
    store.confirmNewGame(clock);
    store.simulateEightHours(clock);
    store.claimGoal('taps', clock);
    store.claimStreak(clock);
    store.claimStaffSet('street-crew', clock);
    store.claimAchievement('sprint-first-win', clock);
    store.updateSettings({ sfx: false }, clock);
    store.markTipSeen('tap-hint', clock);
    store.completeOnboarding(false, clock);
    store.replayOnboarding();
    store.setTab('daily');
    store.setCrewSegment('achievements');
    store.setSimSpeed(10);
    store.cancelModal(clock);

    expect(store.getSnapshot().save).toBe(before.save);
    expect(store.getSnapshot().runtime).toBe(before.runtime);
    expect(events).toEqual([]);
    expect(mem.writes).toHaveLength(writes);

    // flushSave stays callable during a run.
    expect(store.flushSave(clock)).toBe(true);
    expect(mem.writes).toHaveLength(writes + 1);
  });
});

// --- Sprint: taps and buys ------------------------------------------------

describe('Sprint taps and buys', () => {
  it('shares the rolling tap window with the main game', () => {
    const { store } = seedStore();
    for (let index = 0; index < CONSTANTS.TAP_LIMIT; index += 1) store.tapMain(clock);

    store.startSprint(clock);
    store.beginSprintRound(clock);
    const events = collectEvents(store);
    const runBefore = sprintRun(store);

    store.tapSprint(clock); // 11th tap inside the same window
    expect(sprintRun(store)).toBe(runBefore);
    expect(events.filter((event) => event.type === 'tap')).toHaveLength(0);

    clock += 1000;
    store.tapSprint(clock);
    const taps = events.filter(
      (event): event is Extract<GameEvent, { type: 'tap' }> => event.type === 'tap',
    );
    expect(taps).toHaveLength(1);
    expect(taps[0]?.source).toBe('sprint');
    expect(taps[0]?.gain).toBeGreaterThan(0);
    expect(sprintRun(store)?.round.earned).toBeGreaterThan(0);
  });

  it('buys Sprint levels with the temporary wallet only', () => {
    const { store } = seedStore();
    store.startSprint(clock);
    store.beginSprintRound(clock);
    const economy = store.getSnapshot().save.economy;
    const events = collectEvents(store);

    store.buySprint(0, 1, clock);
    const run = sprintRun(store);
    expect(run?.round.levels[0]).toBe(1);
    expect(run?.round.coins).toBeLessThan(run?.round.bankroll ?? 0);
    expect(store.getSnapshot().save.economy).toBe(economy);
    expect(events.filter((event) => event.type === 'purchase')).toEqual([
      expect.objectContaining({ tier: 0, levels: 1, sprint: true }),
    ]);

    store.buySprint(0, 100, clock); // unaffordable
    expect(sprintRun(store)?.round.levels[0]).toBe(1);
    expect(events.at(-1)).toEqual({ type: 'denied', reason: 'unaffordable' });
  });
});

// --- Sprint: pause, restart, quit -----------------------------------------

describe('Sprint pause and abandon', () => {
  it('freezes the run while paused, resumes on Escape, and restarts or quits without records', () => {
    const { store } = seedStore({
      economy: { levels: [1, 0, 0, 0, 0, 0] },
      sprint: { stage: 2 },
    });
    store.startSprint(clock);
    store.beginSprintRound(clock);
    clock += 500;
    store.tapSprint(clock);
    store.sprintPause(clock);

    const paused = sprintRun(store);
    expect(paused?.phase).toBe('paused');
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });

    const coins = store.getSnapshot().save.economy.coins;
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)?.timeRemainingMs).toBe(paused?.timeRemainingMs);
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coins);

    // Taps and buys are ignored while paused.
    const levels = paused?.round.levels[0];
    store.tapSprint(clock);
    store.buySprint(0, 1, clock);
    expect(sprintRun(store)?.round.levels[0]).toBe(levels);
    expect(sprintRun(store)?.round.coins).toBe(paused?.round.coins);

    store.handleEscape(clock);
    expect(sprintRun(store)?.phase).toBe('playing');
    expect(store.getSnapshot().runtime.modal).toBeNull();

    store.sprintPause(clock);
    const records = sprintRecords(store.getSnapshot().save);
    store.sprintRestart(clock);
    expect(sprintRun(store)).toMatchObject({
      stage: 2,
      roundIndex: 0,
      phase: 'round_intro',
      timeRemainingMs: CONSTANTS.SPRINT_ROUND_MS,
    });
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(sprintRecords(store.getSnapshot().save)).toEqual(records);

    store.beginSprintRound(clock);
    store.sprintPause(clock);
    store.sprintQuit(clock);
    expect(sprintRun(store)).toBeNull();
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('home');
    expect(sprintRecords(store.getSnapshot().save)).toEqual(records);
  });

  it('ignores Sprint actions in the wrong phase', () => {
    const { store } = seedStore();
    store.startSprint(clock);
    const intro = sprintRun(store);

    store.sprintQuit(clock);
    store.sprintResume(clock);
    store.sprintRestart(clock);
    store.viewSprintAchievements(clock);
    store.sprintRetry(clock);
    store.exitSprint(clock);
    expect(sprintRun(store)).toBe(intro);

    store.beginSprintRound(clock);
    const playing = sprintRun(store);
    store.sprintRestart(clock);
    store.sprintRetry(clock);
    store.sprintQuit(clock);
    store.exitSprint(clock);
    store.viewSprintAchievements(clock);
    store.beginSprintRound(clock);
    expect(sprintRun(store)).toBe(playing);
  });
});

// --- Sprint: countdown and loss ------------------------------------------

describe('Sprint countdown and loss', () => {
  it('emits descending countdown events and settles a lost round once', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    const events = collectEvents(store);
    store.startSprint(clock);
    store.beginSprintRound(clock);
    for (let index = 0; index < 5; index += 1) store.tapSprint(clock);
    const earned = sprintRun(store)?.round.earned ?? 0;
    expect(earned).toBeGreaterThan(0);

    clock += 56_900;
    store.tick(clock);
    expect(countdowns(events)).toEqual([]);

    clock += 1500;
    store.tick(clock);
    expect(countdowns(events)).toEqual([3, 2]);

    clock += 2000;
    store.tick(clock);
    expect(countdowns(events)).toEqual([3, 2, 1]);

    const lost = sprintRun(store);
    expect(lost?.phase).toBe('lost');
    const save = store.getSnapshot().save;
    expect(save.sprint.roundsPlayed).toBe(1);
    expect(save.sprint.bestScore).toBeCloseTo(earned);
    expect(save.sprint.wins).toBe(0);
    expect(save.sprint.stage).toBe(1);
    expect(save.sprint.winningDays).toEqual([]);
    expect(save.daily.counters.sprintRounds).toBe(1);

    // Extra ticks on a settled phase are no-ops for the run, but the main world runs.
    const eventCount = events.length;
    const coins = store.getSnapshot().save.economy.coins;
    clock += 5000;
    store.tick(clock);
    expect(sprintRun(store)).toBe(lost);
    expect(events).toHaveLength(eventCount);
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coins);

    // Retry starts Round 1 intro at the same stage.
    store.sprintRetry(clock);
    expect(sprintRun(store)).toMatchObject({ stage: 1, phase: 'round_intro', roundIndex: 0 });
    expect(store.getSnapshot().runtime.tab).toBe('sprint');

    // Lose again, then exit to the city. One large tick crosses 3, 2, 1 in order.
    store.beginSprintRound(clock);
    clock += CONSTANTS.SPRINT_ROUND_MS + 1000;
    store.tick(clock);
    expect(countdowns(events)).toEqual([3, 2, 1, 3, 2, 1]);
    expect(sprintRun(store)?.phase).toBe('lost');
    store.exitSprint(clock);
    expect(sprintRun(store)).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('home');
  });
});

// --- Sprint: between rounds ----------------------------------------------

describe('Sprint between rounds', () => {
  it('freezes the Sprint timer in round_clear until the next round starts', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    store.startSprint(clock);
    store.beginSprintRound(clock);

    for (let step = 0; step < 1800 && sprintRun(store)?.phase === 'playing'; step += 1) {
      clock += 100;
      store.tapSprint(clock);
      store.buySprint(0, 'max', clock);
      const run = sprintRun(store);
      if (run !== null && run.phase === 'playing' && run.round.earned >= run.round.quota) {
        clock += run.timeRemainingMs;
        store.tick(clock);
      }
    }

    expect(sprintRun(store)?.phase).toBe('round_clear');
    const cleared = sprintRun(store);
    const coins = store.getSnapshot().save.economy.coins;
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)).toBe(cleared);
    // The main world keeps accruing while the result screen is up.
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coins);

    store.exitSprint(clock);
    store.viewSprintAchievements(clock);
    store.sprintRetry(clock);
    store.sprintQuit(clock);
    store.sprintRestart(clock);
    expect(sprintRun(store)).toBe(cleared);

    store.startNextSprintRound(clock);
    expect(sprintRun(store)?.phase).toBe('playing');
    expect(sprintRun(store)?.roundIndex).toBe(1);
  });
});

// --- Sprint: win ----------------------------------------------------------

describe('Sprint win', () => {
  it('wins through real actions, isolates the main save and opens achievements', () => {
    const { store } = seedStore();
    const before = store.getSnapshot().save;
    const events = collectEvents(store);

    playWinningSprint(store);

    const won = sprintRun(store);
    expect(won?.phase).toBe('won');
    const save = store.getSnapshot().save;

    expect(save.sprint.stage).toBe(2);
    expect(save.sprint.wins).toBe(1);
    expect(save.sprint.roundsPlayed).toBe(3);
    expect(save.sprint.winningDays).toEqual([localDateKey(clock)]);
    expect(save.sprint.bestScore).toBeGreaterThan(0);
    expect(save.daily.counters.sprintRounds).toBe(3);
    expect(save.daily.counters.sprintWins).toBe(1);

    // Main-game slices are untouched by Sprint play.
    expect(save.meta).toEqual(before.meta);
    expect(save.onboarding).toEqual(before.onboarding);
    expect(save.settings).toEqual(before.settings);
    expect(save.economy).toEqual(before.economy);
    expect(save.boost).toEqual(before.boost);
    expect(save.ads).toEqual(before.ads);
    expect(save.rp).toEqual(before.rp);
    expect(save.streak).toEqual(before.streak);
    expect(save.achievements).toEqual(before.achievements);
    expect(save.daily.goals).toEqual(before.daily.goals);
    expect(save.daily.claimedTemplateIds).toEqual(before.daily.claimedTemplateIds);
    expect({ ...save.daily.counters, sprintRounds: 0, sprintWins: 0 }).toEqual({
      ...before.daily.counters,
      sprintRounds: 0,
      sprintWins: 0,
    });
    expect(save.staff.unlockedIds).toEqual([...before.staff.unlockedIds, 'mechanic']);

    expect(events.filter((event) => event.type === 'sprintRoundClear')).toHaveLength(2);
    expect(events.filter((event) => event.type === 'sprintWin')).toHaveLength(1);
    expect(
      events.filter((event) => event.type === 'staffUnlocked' && event.staffId === 'mechanic'),
    ).toHaveLength(1);
    expect(events.filter((event) => event.type === 'achievementReady')).toHaveLength(1);

    // A won run consumes no more Sprint timer.
    const rawSave = serializeSave(save);
    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)).toBe(won);
    expect(serializeSave(store.getSnapshot().save)).toBe(rawSave);

    store.viewSprintAchievements(clock);
    expect(sprintRun(store)).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('crew');
    expect(store.getSnapshot().runtime.crewSegment).toBe('achievements');
  });

  it('exits a won run back to the city', () => {
    const { store } = seedStore();
    playWinningSprint(store);
    expect(sprintRun(store)?.phase).toBe('won');

    store.exitSprint(clock);
    expect(sprintRun(store)).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('home');
  });
});

// --- Visibility -----------------------------------------------------------

describe('visibility', () => {
  it('auto-pauses a playing run on hide, stores the departure and never auto-resumes', () => {
    const { store, mem } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    store.startSprint(clock);
    store.beginSprintRound(clock);
    clock += 500;
    store.tapSprint(clock);
    const beforeHide = sprintRun(store);

    clock += 500;
    store.handleVisibilityChange(false, clock);
    const paused = sprintRun(store);
    expect(paused?.phase).toBe('paused');
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });
    expect(paused?.timeRemainingMs).toBe((beforeHide?.timeRemainingMs ?? 0) - 500);
    expect(mem.writes.at(-1)?.meta.lastSeenAt).toBe(clock);

    clock += 1000;
    store.tick(clock);
    expect(sprintRun(store)).toBe(paused);

    clock += 1000;
    store.handleVisibilityChange(true, clock);
    expect(sprintRun(store)?.phase).toBe('paused');
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });
  });

  it('silently settles a short absence and keeps the pause modal', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    store.startSprint(clock);
    store.beginSprintRound(clock);
    store.handleVisibilityChange(false, clock);
    const coinsAtHide = store.getSnapshot().save.economy.coins;

    clock += 30_000;
    store.handleVisibilityChange(true, clock);

    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });
    expect(sprintRun(store)?.phase).toBe('paused');
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coinsAtHide);
  });

  it('opens a pending haul over the paused run and restores pause after collecting', () => {
    const { store, mem } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });
    store.startSprint(clock);
    store.beginSprintRound(clock);
    store.handleVisibilityChange(false, clock);

    clock += 120_000;
    store.handleVisibilityChange(true, clock);
    const pending = store.getSnapshot().runtime.pendingOffline;
    expect(pending).not.toBeNull();
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'offline', haul: pending });
    expect(sprintRun(store)?.phase).toBe('paused');
    expect(store.getSnapshot().save.sprint.roundsPlayed).toBe(0);

    const writes = mem.writes.length;
    const parked = store.getSnapshot().save;
    clock += 5000;
    store.tick(clock);
    expect(store.getSnapshot().save).toBe(parked);
    expect(store.flushSave(clock)).toBe(true);
    expect(mem.writes).toHaveLength(writes);

    const coins = parked.economy.coins;
    store.collectOffline(clock);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });
    expect(sprintRun(store)?.phase).toBe('paused');
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coins);
    expect(mem.writes).toHaveLength(writes + 1);

    // Collecting twice cannot credit the haul a second time.
    const collected = store.getSnapshot().save;
    store.collectOffline(clock);
    expect(store.getSnapshot().save).toBe(collected);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();

    // A reload-equivalent store discards the run without record changes.
    const reloaded = createStore({ storage: mem.storage });
    expect(sprintRun(reloaded)).toBeNull();
    expect(reloaded.getSnapshot().save.sprint).toEqual(store.getSnapshot().save.sprint);
  });

  it('defers offline settlement until an active ad finishes after returning', async () => {
    const ad = deferredAdProvider();
    const { store, mem } = seedStore(
      { economy: { levels: [1, 0, 0, 0, 0, 0] } },
      { adProvider: ad.provider },
    );
    store.watchAd(clock);

    clock += 5000;
    store.handleVisibilityChange(false, clock);
    expect(mem.writes.at(-1)?.meta.lastSeenAt).toBe(clock);

    clock += 120_000;
    store.handleVisibilityChange(true, clock);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(store.getSnapshot().runtime.modal).toBeNull();

    resolveNextAd(ad, 'completed');
    await flushMicrotasks();

    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(store.getSnapshot().runtime.pendingOffline).not.toBeNull();
    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');
  });

  it('does not flip a sub-60s deferred absence to pending because the ad finished late', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore(
      { economy: { levels: [1, 0, 0, 0, 0, 0] } },
      { adProvider: ad.provider },
    );
    store.watchAd(clock);

    clock += 5000;
    store.handleVisibilityChange(false, clock);

    clock += 55_000;
    store.handleVisibilityChange(true, clock);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();

    // Still online under the ad overlay for 10s after returning.
    clock += 10_000;
    store.tick(clock);

    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();

    // 55s absence settles silently; the 10s after return was ticked online once.
    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(store.getSnapshot().runtime.modal).toBeNull();
    // 0.5 coins/s: 5s before hide + 10s online after return + 55s silent absence.
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(35);
  });

  it('computes a deferred pending haul from hide to return only', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore(
      {
        economy: { levels: [1, 0, 0, 0, 0, 0] },
        boost: { remainingMs: 300_000, cooldownMs: 0 },
      },
      { adProvider: ad.provider },
    );
    store.watchAd(clock);

    clock += 5000;
    store.handleVisibilityChange(false, clock);

    clock += 120_000;
    store.handleVisibilityChange(true, clock);

    // 3s of online time under the still-active ad before it finishes.
    clock += 3000;
    store.tick(clock);

    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();

    const haul = store.getSnapshot().runtime.pendingOffline;
    expect(haul).not.toBeNull();
    expect(haul?.rawElapsedMs).toBe(120_000);
    expect(haul?.totalCoins).toBeCloseTo(120);
    expect(haul?.afterBoostMs).toBe(172_000);
    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');
    // Pending settlement leaves the save untouched: only the two online ticks paid out.
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(8);
    expect(store.getSnapshot().save.boost.remainingMs).toBe(292_000);

    store.collectOffline(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(128);
    expect(store.getSnapshot().save.boost.remainingMs).toBe(172_000);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
  });
});

// --- Ads: ticket flow -----------------------------------------------------

describe('simulated ads', () => {
  it('starts one ticket session and calls the provider once', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);

    store.watchAd(clock);
    const session = store.getSnapshot().runtime.adSession;
    expect(session).toMatchObject({ boostDurationMs: CONSTANTS.AD_BOOST_BASE_MS, startedAt: NOW });
    expect(session?.ticketId).toBe('t1');
    expect(ad.requests).toEqual([
      { ticketId: 't1', overlayDurationMs: CONSTANTS.AD_COUNTDOWN_MS },
    ]);
    expect(events).toEqual([{ type: 'adStarted', ticketId: 't1' }]);

    store.watchAd(clock);
    expect(ad.requests).toHaveLength(1);
    expect(events.at(-1)).toEqual({ type: 'denied', reason: 'ad_active' });

    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();
  });

  it('applies the reward exactly once on completion', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);
    const notified: Array<string | null> = [];
    store.subscribe(() => notified.push(store.getSnapshot().runtime.adSession?.ticketId ?? null));

    store.watchAd(clock);
    resolveNextAd(ad, 'completed');
    await flushMicrotasks();

    const save = store.getSnapshot().save;
    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(save.rp.entries).toHaveLength(1);
    expect(save.rp.entries[0]).toMatchObject({ type: 'ad', amount: 10, source: 'ad:t1' });
    expect(save.boost).toEqual({
      remainingMs: CONSTANTS.AD_BOOST_BASE_MS,
      cooldownMs: CONSTANTS.BOOST_COOLDOWN_MS,
    });
    expect(save.ads.watchedToday).toBe(1);
    expect(save.economy.counters.adsWatched).toBe(1);
    expect(save.daily.counters.adsWatched).toBe(1);
    expect(events.filter((event) => event.type === 'adRewarded')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'adCancelled')).toHaveLength(0);
    // The notification carrying the reward already sees a cleared session.
    expect(notified.at(-1)).toBeNull();

    // The cooldown starts at completion, so an immediate retry is denied.
    store.watchAd(clock);
    expect(events.at(-1)).toEqual({ type: 'denied', reason: 'cooldown' });
    expect(ad.requests).toHaveLength(1);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
  });

  it('credits once when a misbehaving thenable invokes fulfillment twice', () => {
    const requests: AdRequest[] = [];
    const provider: RewardAdProvider = {
      playAd(request: AdRequest): Promise<AdOutcome> {
        requests.push(request);
        const thenable = {
          then(onFulfilled: (outcome: AdOutcome) => void): unknown {
            onFulfilled('completed');
            onFulfilled('completed');
            return thenable;
          },
        };
        return thenable as unknown as Promise<AdOutcome>;
      },
    };
    const { store } = seedStore({}, { adProvider: provider });
    const events = collectEvents(store);

    store.watchAd(clock);

    expect(requests).toHaveLength(1);
    const save = store.getSnapshot().save;
    expect(save.rp.entries).toHaveLength(1);
    expect(save.boost).toEqual({
      remainingMs: CONSTANTS.AD_BOOST_BASE_MS,
      cooldownMs: CONSTANTS.BOOST_COOLDOWN_MS,
    });
    expect(save.ads.watchedToday).toBe(1);
    expect(save.economy.counters.adsWatched).toBe(1);
    expect(events.filter((event) => event.type === 'adRewarded')).toHaveLength(1);
    expect(store.getSnapshot().runtime.adSession).toBeNull();
  });

  it('ignores a late provider cancel after completion', async () => {
    const provider = new SimulatedAdProvider({ now: () => clock });
    const { store } = seedStore({}, { adProvider: provider });

    store.watchAd(clock);
    clock += CONSTANTS.AD_COUNTDOWN_MS;
    vi.advanceTimersByTime(CONSTANTS.AD_COUNTDOWN_MS);
    await flushMicrotasks();

    const save = store.getSnapshot().save;
    const events = collectEvents(store);
    store.getAdPresenter()?.cancel();
    await flushMicrotasks();

    expect(store.getSnapshot().save).toBe(save);
    expect(events).toEqual([]);
  });

  it('settles a synchronous provider throw as cancellation', () => {
    const provider: RewardAdProvider = {
      playAd(): Promise<AdOutcome> {
        throw new Error('boom');
      },
    };
    const { store } = seedStore({}, { adProvider: provider });
    const events = collectEvents(store);

    expect(() => {
      store.watchAd(clock);
    }).not.toThrow();

    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(events.map((event) => event.type)).toEqual(['adStarted', 'adCancelled']);
    const save = store.getSnapshot().save;
    expect(save.rp.entries).toHaveLength(0);
    expect(save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(save.ads.watchedToday).toBe(0);
    expect(save.economy.counters.adsWatched).toBe(0);
  });

  it('settles a rejected ad promise as cancellation', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);

    store.watchAd(clock);
    rejectNextAd(ad);
    await flushMicrotasks();

    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(events.at(-1)).toEqual({ type: 'adCancelled', ticketId: 't1' });
    const save = store.getSnapshot().save;
    expect(save.rp.entries).toHaveLength(0);
    expect(save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(save.ads.watchedToday).toBe(0);
  });

  it('treats a cancelled resolution as no reward and stays immediately eligible', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });

    store.watchAd(clock);
    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();

    expect(store.getSnapshot().runtime.adSession).toBeNull();
    const save = store.getSnapshot().save;
    expect(save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(save.rp.entries).toHaveLength(0);
    expect(save.ads.watchedToday).toBe(0);

    store.watchAd(clock); // no cooldown after a cancelled ad
    expect(ad.requests).toHaveLength(2);
    expect(store.getSnapshot().runtime.adSession).not.toBeNull();
    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();
  });

  it('unlocks Performer after the third completed ad and snapshots later durations', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);

    const granted: number[] = [];
    for (let index = 0; index < 3; index += 1) {
      if (index > 0) clock += CONSTANTS.BOOST_COOLDOWN_MS;
      store.watchAd(clock);
      granted.push(store.getSnapshot().runtime.adSession?.boostDurationMs ?? 0);
      resolveNextAd(ad, 'completed');
      await flushMicrotasks();
    }

    expect(granted).toEqual([
      CONSTANTS.AD_BOOST_BASE_MS,
      CONSTANTS.AD_BOOST_BASE_MS,
      CONSTANTS.AD_BOOST_BASE_MS,
    ]);
    expect(store.getSnapshot().save.staff.unlockedIds).toContain('performer');
    expect(
      events.filter((event) => event.type === 'staffUnlocked' && event.staffId === 'performer'),
    ).toHaveLength(1);
    // Three boosts, minus the two cooldown waits that also burned boost.
    const boostAfterThree = 3 * CONSTANTS.AD_BOOST_BASE_MS - 2 * CONSTANTS.BOOST_COOLDOWN_MS;
    expect(store.getSnapshot().save.boost.remainingMs).toBe(boostAfterThree);

    // Burn one full Performer boost to make room for another session.
    const performerBoost = CONSTANTS.AD_BOOST_BASE_MS + CONSTANTS.AD_BOOST_PERFORMER_MS;
    clock += performerBoost;
    store.tick(clock);
    expect(store.getSnapshot().save.boost.remainingMs).toBe(boostAfterThree - performerBoost);

    store.watchAd(clock);
    expect(store.getSnapshot().runtime.adSession?.boostDurationMs).toBe(
      CONSTANTS.AD_BOOST_BASE_MS + CONSTANTS.AD_BOOST_PERFORMER_MS,
    );
    expect(ad.requests.at(-1)).toEqual({ ticketId: 't4', overlayDurationMs: 5000 });
    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();
  });

  it('denies ineligible ads in precedence order without touching the provider or save', async () => {
    // Active ad > daily cap (fabricated runtime: a real ad cannot coexist with a full cap).
    const activeStore = seedStore({
      ads: { watchedToday: 8 },
      boost: { remainingMs: CONSTANTS.BOOST_CAP_MS, cooldownMs: 5000 },
    });
    forceRuntime(activeStore.store, {
      adSession: { ticketId: 'forced', boostDurationMs: 1000, startedAt: clock },
    });
    const activeEvents = collectEvents(activeStore.store);
    const activeSave = activeStore.store.getSnapshot().save;
    activeStore.store.watchAd(clock);
    expect(activeEvents).toEqual([{ type: 'denied', reason: 'ad_active' }]);
    expect(activeStore.store.getSnapshot().save).toBe(activeSave);

    // Daily cap: 8 before relocation, 20 after.
    const cappedAd = deferredAdProvider();
    const capped = seedStore({ ads: { watchedToday: 8 } }, { adProvider: cappedAd.provider });
    const cappedEvents = collectEvents(capped.store);
    const cappedSave = capped.store.getSnapshot().save;
    capped.store.watchAd(clock);
    expect(cappedEvents).toEqual([{ type: 'denied', reason: 'daily_cap' }]);
    expect(cappedAd.requests).toHaveLength(0);
    expect(capped.store.getSnapshot().save).toBe(cappedSave);

    const relocatedAd = deferredAdProvider();
    const relocated = seedStore(
      { ads: { watchedToday: 8 }, economy: { relocationCount: 1 } },
      { adProvider: relocatedAd.provider },
    );
    relocated.store.watchAd(clock);
    expect(relocatedAd.requests).toHaveLength(1);
    resolveNextAd(relocatedAd, 'cancelled');
    await flushMicrotasks();

    const capped20Ad = deferredAdProvider();
    const capped20 = seedStore(
      { ads: { watchedToday: 20 }, economy: { relocationCount: 1 } },
      { adProvider: capped20Ad.provider },
    );
    const capped20Events = collectEvents(capped20.store);
    capped20.store.watchAd(clock);
    expect(capped20Events).toEqual([{ type: 'denied', reason: 'daily_cap' }]);
    expect(capped20Ad.requests).toHaveLength(0);

    // Storage full: 3h - 60min + 1ms without Performer; 3h - 70min + 1ms with.
    const fullAd = deferredAdProvider();
    const full = seedStore(
      { boost: { remainingMs: CONSTANTS.BOOST_CAP_MS - CONSTANTS.AD_BOOST_BASE_MS + 1 } },
      { adProvider: fullAd.provider },
    );
    const fullEvents = collectEvents(full.store);
    full.store.watchAd(clock);
    expect(fullEvents).toEqual([{ type: 'denied', reason: 'storage_full' }]);
    expect(fullAd.requests).toHaveLength(0);

    const performerAd = deferredAdProvider();
    const performer = seedStore(
      {
        boost: {
          remainingMs:
            CONSTANTS.BOOST_CAP_MS -
            (CONSTANTS.AD_BOOST_BASE_MS + CONSTANTS.AD_BOOST_PERFORMER_MS) +
            1,
        },
        staff: { unlockedIds: ['performer'] },
      },
      { adProvider: performerAd.provider },
    );
    const performerEvents = collectEvents(performer.store);
    performer.store.watchAd(clock);
    expect(performerEvents).toEqual([{ type: 'denied', reason: 'storage_full' }]);
    expect(performerAd.requests).toHaveLength(0);

    // Storage beats cooldown when both apply.
    const fullCooldownAd = deferredAdProvider();
    const fullCooldown = seedStore(
      {
        boost: {
          remainingMs: CONSTANTS.BOOST_CAP_MS - CONSTANTS.AD_BOOST_BASE_MS + 1,
          cooldownMs: 5000,
        },
      },
      { adProvider: fullCooldownAd.provider },
    );
    const fullCooldownEvents = collectEvents(fullCooldown.store);
    fullCooldown.store.watchAd(clock);
    expect(fullCooldownEvents).toEqual([{ type: 'denied', reason: 'storage_full' }]);
    expect(fullCooldownAd.requests).toHaveLength(0);

    // Cooldown.
    const cooldownAd = deferredAdProvider();
    const cooldown = seedStore({ boost: { cooldownMs: 5000 } }, { adProvider: cooldownAd.provider });
    const cooldownEvents = collectEvents(cooldown.store);
    cooldown.store.watchAd(clock);
    expect(cooldownEvents).toEqual([{ type: 'denied', reason: 'cooldown' }]);
    expect(cooldownAd.requests).toHaveLength(0);

    // Exact fit is allowed.
    const fitAd = deferredAdProvider();
    const fit = seedStore(
      { boost: { remainingMs: CONSTANTS.BOOST_CAP_MS - CONSTANTS.AD_BOOST_BASE_MS } },
      { adProvider: fitAd.provider },
    );
    fit.store.watchAd(clock);
    expect(fitAd.requests).toHaveLength(1);
    resolveNextAd(fitAd, 'cancelled');
    await flushMicrotasks();
  });

  it('rolling the calendar during an ad still pays the ticket on the new day', async () => {
    clock = new Date(2026, 0, 15, 23, 59, 58).getTime();
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });

    store.watchAd(clock);
    clock += 5000;
    resolveNextAd(ad, 'completed');
    await flushMicrotasks();

    const save = store.getSnapshot().save;
    expect(save.ads.dayKey).toBe(localDateKey(clock));
    expect(save.daily.dayKey).toBe(localDateKey(clock));
    expect(save.ads.watchedToday).toBe(1);
    expect(save.daily.counters.adsWatched).toBe(1);
    expect(save.boost.remainingMs).toBe(CONSTANTS.AD_BOOST_BASE_MS);
    expect(save.rp.entries).toHaveLength(1);
  });

  it('keeps the main world running during an ad without retroactive boost', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore(
      { economy: { levels: [1, 0, 0, 0, 0, 0] } },
      { adProvider: ad.provider },
    );
    store.setSimSpeed(10);

    store.watchAd(clock);
    clock += 5000;
    resolveNextAd(ad, 'completed');
    await flushMicrotasks();

    const save = store.getSnapshot().save;
    // 0.5 coins/s x 5s real x 10 sim speed, all before the boost starts.
    expect(save.economy.coins).toBeCloseTo(25);
    expect(save.boost).toEqual({
      remainingMs: CONSTANTS.AD_BOOST_BASE_MS,
      cooldownMs: CONSTANTS.BOOST_COOLDOWN_MS,
    });
  });

  it('denies ads while a Sprint run or a modal is active', () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);

    store.startSprint(clock);
    store.watchAd(clock);
    expect(events).toEqual([{ type: 'denied', reason: 'sprint_active' }]);
    expect(ad.requests).toHaveLength(0);

    store.beginSprintRound(clock);
    store.sprintPause(clock);
    store.sprintQuit(clock);
    expect(sprintRun(store)).toBeNull();

    // Fresh onboarding store has a modal.
    const modalStore = createStore({ storage: memoryStorage().storage, adProvider: ad.provider });
    const modalEvents = collectEvents(modalStore);
    modalStore.watchAd(clock);
    expect(modalEvents).toEqual([{ type: 'denied', reason: 'modal_open' }]);
    expect(ad.requests).toHaveLength(0);
  });

  it('cancels an active ad on Escape through the presenting provider', async () => {
    const provider = new SimulatedAdProvider({ now: () => clock });
    const { store } = seedStore({}, { adProvider: provider });
    const events = collectEvents(store);

    store.watchAd(clock);
    expect(store.getSnapshot().runtime.adSession).not.toBeNull();
    expect(provider.getOverlaySnapshot().visible).toBe(true);

    store.handleEscape(clock);
    await flushMicrotasks();

    expect(store.getSnapshot().runtime.adSession).toBeNull();
    expect(provider.getOverlaySnapshot().visible).toBe(false);
    expect(events.map((event) => event.type)).toEqual(['adStarted', 'adCancelled']);
    const save = store.getSnapshot().save;
    expect(save.rp.entries).toHaveLength(0);
    expect(save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(save.ads.watchedToday).toBe(0);
  });

  it('leaves an active ad alone on Escape when the provider cannot present', async () => {
    const ad = deferredAdProvider();
    const { store } = seedStore({}, { adProvider: ad.provider });
    const events = collectEvents(store);

    store.watchAd(clock);
    store.handleEscape(clock);

    expect(store.getSnapshot().runtime.adSession).not.toBeNull();
    expect(events).toEqual([{ type: 'adStarted', ticketId: 't1' }]);

    resolveNextAd(ad, 'cancelled');
    await flushMicrotasks();
    expect(store.getSnapshot().runtime.adSession).toBeNull();
  });
});

// --- Ad presenter ---------------------------------------------------------

describe('getAdPresenter', () => {
  it('returns the simulated provider when its shape satisfies AdPresentingProvider', () => {
    const provider = new SimulatedAdProvider({ now: () => clock });
    const { store } = seedStore({}, { adProvider: provider });
    const presenter = store.getAdPresenter();

    expect(presenter).toBe(provider);
    expect(presenter).not.toBeNull();
    expect(typeof presenter?.playAd).toBe('function');
    expect(typeof presenter?.subscribe).toBe('function');
    expect(typeof presenter?.getOverlaySnapshot).toBe('function');
    expect(typeof presenter?.cancel).toBe('function');
  });

  it('returns null for a plain RewardAdProvider', () => {
    const provider: RewardAdProvider = { playAd: () => Promise.resolve('completed') };
    const { store } = seedStore({}, { adProvider: provider });

    expect(store.getAdPresenter()).toBeNull();
  });
});
