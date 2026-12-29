/**
 * Game store behavior: construction/load, time, persistence, main actions,
 * offline flow, meta claims and runtime/modals.
 *
 * A few runtime states (ad session, Sprint run, pause modal) are only reachable
 * through Task 16's actions; their decision/guard branches are exercised here
 * by seeding the runtime object directly through `forceRuntime`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RewardAdProvider } from '../../ads/RewardAdProvider';
import { computeOfflineHaul } from '../../game/offline';
import { localDateKey } from '../../game/calendar';
import { serializeSave } from '../../game/save';
import { startSprintRun } from '../../game/sprint';
import type {
  AdSession,
  GameEvent,
  GameSnapshot,
  OfflineHaul,
  RuntimeState,
  SimSpeed,
} from '../../game/types';
import type { SaveStorage } from '../saveStorage';
import { makeSave, memoryStorage } from '../../test/fixtures';
import { createGameStore, type GameStore, type GameStoreDeps } from '../gameStore';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
let clock = NOW;

beforeEach(() => {
  clock = NOW;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
});

interface TestStoreOptions {
  storage?: SaveStorage;
  adProvider?: RewardAdProvider;
}

function createStore(options: TestStoreOptions = {}): GameStore {
  const deps: GameStoreDeps = {
    now: () => clock,
    makeSeed: () => 777,
    prefersReducedMotion: () => false,
  };
  if (options.storage !== undefined) deps.storage = options.storage;
  if (options.adProvider !== undefined) deps.adProvider = options.adProvider;
  return createGameStore(deps);
}

/** Seed a runtime state that only Task 16's public actions can create otherwise. */
function forceRuntime(store: GameStore, patch: Partial<RuntimeState>): void {
  const internal = store as unknown as { runtime: RuntimeState; snapshot: GameSnapshot };
  internal.runtime = { ...internal.runtime, ...patch };
  internal.snapshot = { save: internal.snapshot.save, runtime: internal.runtime };
}

function seedStore(overrides: Parameters<typeof makeSave>[1] = {}): { store: GameStore; mem: ReturnType<typeof memoryStorage> } {
  const mem = memoryStorage(serializeSave(makeSave(NOW, overrides)));
  return { store: createStore({ storage: mem.storage }), mem };
}

function adSession(): AdSession {
  return { ticketId: 'ticket-1', boostDurationMs: 60_000, startedAt: NOW };
}

function offlineHaul(): OfflineHaul {
  return computeOfflineHaul(makeSave(NOW, { economy: { levels: [1, 0, 0, 0, 0, 0] } }), 120_000, 'normal', NOW);
}

describe('construction and load', () => {
  it('creates a fresh save with runtime defaults and no timers until start()', () => {
    const mem = memoryStorage();
    const store = createStore({ storage: mem.storage });
    const snapshot = store.getSnapshot();

    expect(snapshot.runtime).toEqual({
      simSpeed: 1,
      tab: 'home',
      crewSegment: 'staff',
      moreView: 'hub',
      storyChapterId: null,
      modal: { kind: 'onboarding', replay: false },
      sprint: null,
      adSession: null,
      pendingOffline: null,
      toasts: [],
      storageBanner: null,
      visible: true,
    });
    expect(snapshot.save.onboarding.completed).toBe(false);
    expect(snapshot.save.meta.seed).toBe(777);
    expect(snapshot.save.settings).toEqual({ sfx: true, music: true, reduceMotion: false });
    expect(snapshot.save.daily.goals).toHaveLength(3);
    expect(mem.writes).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);

    store.start();
    expect(vi.getTimerCount()).toBe(1);
    store.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports a corrupt save with a banner and toast, then starts fresh', () => {
    const mem = memoryStorage('{not json');
    const store = createStore({ storage: mem.storage });
    const snapshot = store.getSnapshot();

    expect(snapshot.runtime.storageBanner).toBe('corrupt-reset');
    expect(snapshot.runtime.modal).toEqual({ kind: 'onboarding', replay: false });
    expect(snapshot.runtime.toasts).toHaveLength(1);
    expect(snapshot.runtime.toasts[0]).toMatchObject({
      message: 'Save was damaged — started fresh',
      tone: 'info',
    });
    expect(mem.raw()).toBe('{not json');
    expect(mem.writes).toHaveLength(0);
  });

  it('reports unavailable storage and clears the banner after a successful retry', () => {
    const mem = memoryStorage(serializeSave(makeSave(NOW)));
    mem.failNextSaves(1);
    const unavailableLoad: SaveStorage = {
      load: () => ({ save: makeSave(NOW), notice: 'storage-unavailable' }),
      save: (save) => mem.storage.save(save),
    };
    const store = createStore({ storage: unavailableLoad });

    expect(store.getSnapshot().runtime.storageBanner).toBe('storage-unavailable');
    expect(store.getSnapshot().runtime.toasts[0]).toMatchObject({
      message: 'Storage unavailable — progress won’t be saved this session',
      tone: 'warn',
    });

    // A change schedules an autosave; the first write fails and keeps the banner.
    store.tapMain(NOW);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(0);
    expect(store.getSnapshot().runtime.storageBanner).toBe('storage-unavailable');
    expect(
      store.getSnapshot().runtime.toasts.filter((toast) => toast.tone === 'warn'),
    ).toHaveLength(1);

    // The retry succeeds: banner clears and the success toast appears.
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(store.getSnapshot().runtime.storageBanner).toBeNull();
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe('Saving restored');
  });

  it('silently credits a sub-60s absence once and writes it synchronously', () => {
    const departure = makeSave(NOW - 30_000, {
      economy: { levels: [1, 0, 0, 0, 0, 0], coins: 10 },
      boost: { remainingMs: 60_000, cooldownMs: 5_000 },
    });
    const mem = memoryStorage(serializeSave(departure));
    const store = createStore({ storage: mem.storage });
    const snapshot = store.getSnapshot();

    expect(snapshot.runtime.modal).toBeNull();
    // 0.5 coins/s for 30s, doubled by the active boost.
    expect(snapshot.save.economy.coins).toBeCloseTo(40);
    expect(snapshot.save.economy.lifetimeCoinsEarned).toBeCloseTo(30);
    expect(snapshot.save.meta.lastSeenAt).toBe(NOW);
    expect(snapshot.save.boost).toEqual({ remainingMs: 30_000, cooldownMs: 0 });
    expect(mem.writes).toHaveLength(1);

    // Reloading at the same instant does not double-credit the old interval.
    const reloaded = createStore({ storage: mem.storage });
    expect(reloaded.getSnapshot().save.economy.coins).toBe(40);
    expect(reloaded.getSnapshot().save.boost).toEqual({ remainingMs: 30_000, cooldownMs: 0 });
    expect(mem.writes).toHaveLength(1);
  });

  it('keeps a >=60s absence pending with zero writes until collected exactly once', () => {
    const departure = makeSave(NOW - 120_000, {
      economy: { levels: [1, 0, 0, 0, 0, 0], coins: 0 },
    });
    const rawDeparture = serializeSave(departure);
    const mem = memoryStorage(rawDeparture);
    const store = createStore({ storage: mem.storage });
    const pending = store.getSnapshot().runtime.pendingOffline;

    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'offline', haul: pending });
    expect(pending?.kind).toBe('normal');
    expect(pending?.totalCoins).toBeCloseTo(60);
    expect(mem.writes).toHaveLength(0);
    expect(mem.raw()).toBe(rawDeparture);

    // A second store loaded at the same instant recomputes the same haul.
    const second = createStore({ storage: mem.storage });
    expect(second.getSnapshot().runtime.pendingOffline).toEqual(pending);

    // World time does not advance while the haul is pending.
    clock += 5000;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBe(0);
    expect(mem.writes).toHaveLength(0);
    expect(mem.raw()).toBe(rawDeparture);
    expect(store.flushSave(clock)).toBe(true);
    expect(mem.writes).toHaveLength(0);
    expect(mem.raw()).toBe(rawDeparture);

    store.collectOffline(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(60);
    expect(store.getSnapshot().save.meta.lastSeenAt).toBe(clock);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(mem.writes).toHaveLength(1);

    const rawAfterCollect = mem.raw();
    store.collectOffline(clock);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(rawAfterCollect);
  });

  it('shows onboarding after collecting a pending haul when onboarding is incomplete', () => {
    const departure = makeSave(NOW - 120_000, {
      onboarding: { completed: false },
      economy: { levels: [1, 0, 0, 0, 0, 0] },
    });
    const mem = memoryStorage(serializeSave(departure));
    const store = createStore({ storage: mem.storage });

    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');
    store.collectOffline(NOW);
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: false });
  });

  it('rolls the calendar on load and toasts the new day', () => {
    const yesterday = '2026-01-14';
    const mem = memoryStorage(
      serializeSave(makeSave(NOW, { daily: { dayKey: yesterday }, ads: { dayKey: yesterday } })),
    );
    const store = createStore({ storage: mem.storage });

    expect(store.getSnapshot().save.daily.dayKey).toBe(localDateKey(NOW));
    expect(store.getSnapshot().runtime.toasts[0]?.message).toBe(
      'A new day in the market — daily goals refreshed',
    );
    expect(mem.writes).toHaveLength(1);
  });

  it('reconciles staff unlocks on load and toasts them', () => {
    const mem = memoryStorage(
      serializeSave(makeSave(NOW, { economy: { counters: { taps: 25 } } })),
    );
    const store = createStore({ storage: mem.storage });

    expect(store.getSnapshot().save.staff.unlockedIds).toContain('cashier');
    expect(
      store.getSnapshot().runtime.toasts.some((toast) => toast.message === 'Cashier joined your crew!'),
    ).toBe(true);
    expect(mem.writes).toHaveLength(1);
  });
});

describe('tick', () => {
  it('advances the world by realDelta * simSpeed', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });

    store.setSimSpeed(10);
    clock += 100;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(0.5);

    store.setSimSpeed(1);
    clock += 100;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(0.55);
  });

  it('ignores clock-backwards ticks and never rewinds lastTick', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });

    clock += 100;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(0.05);

    clock -= 5000;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(0.05);

    clock += 5100; // back to the previous tick time + 100
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(0.1);
  });

  it('does not tick while hidden and settles the absence on return', () => {
    const { store, mem } = seedStore();

    store.handleVisibilityChange(false, clock);
    expect(store.getSnapshot().runtime.visible).toBe(false);
    expect(mem.writes.at(-1)?.meta.lastSeenAt).toBe(NOW);

    const coinsWhileHidden = store.getSnapshot().save.economy.coins;
    clock += 500;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBe(coinsWhileHidden);

    store.handleVisibilityChange(true, clock);
    expect(store.getSnapshot().runtime.visible).toBe(true);
    expect(store.getSnapshot().save.economy.coins).toBe(coinsWhileHidden);
  });

  it('opens the offline modal when returning after >= 60s', () => {
    const { store } = seedStore({ economy: { levels: [1, 0, 0, 0, 0, 0] } });

    store.handleVisibilityChange(false, clock);
    clock += 120_000;
    store.handleVisibilityChange(true, clock);

    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');
    expect(store.getSnapshot().runtime.pendingOffline).not.toBeNull();
  });
});

describe('main actions', () => {
  it('limits taps to 10 per rolling second and emits one tap event each', () => {
    const { store } = seedStore();
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    for (let index = 0; index < 10; index += 1) store.tapMain(NOW);
    const coinsAfterTen = store.getSnapshot().save.economy.coins;
    expect(coinsAfterTen).toBeGreaterThan(0);
    expect(events.filter((event) => event.type === 'tap')).toHaveLength(10);

    store.tapMain(NOW);
    expect(store.getSnapshot().save.economy.coins).toBe(coinsAfterTen);
    expect(events.filter((event) => event.type === 'tap')).toHaveLength(10);

    clock += 1000;
    store.tapMain(clock);
    expect(store.getSnapshot().save.economy.coins).toBeGreaterThan(coinsAfterTen);
    expect(events.filter((event) => event.type === 'tap')).toHaveLength(11);
  });

  it('buys x1/x10/max and emits denied events for locked or unaffordable tiers', () => {
    const { store } = seedStore({ economy: { coins: 500 } });
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    store.buy(1, 1, NOW); // tier 1 locked
    store.buy(0, 100, NOW); // unaffordable
    store.buy(0, 1, NOW);
    store.buy(0, 10, NOW);
    store.buy(0, 'max', NOW);
    store.buy(5, 1, NOW); // locked
    store.buy(0, 1, NOW); // max spent the wallet

    const levels = store.getSnapshot().save.economy.levels[0] ?? 0;
    expect(levels).toBeGreaterThanOrEqual(11);
    expect(store.getSnapshot().save.economy.coins).toBeLessThan(100);
    expect(events.filter((event) => event.type === 'purchase')).toHaveLength(3);
    expect(events.filter((event) => event.type === 'denied').length).toBeGreaterThanOrEqual(3);
    expect(store.getSnapshot().runtime.toasts[0]?.message).toBe('Street Stand unlocked');
  });

  it('ignores taps and buys while a modal or ad overlay is open', () => {
    const onboarding = createStore({ storage: memoryStorage().storage });
    const coins = onboarding.getSnapshot().save.economy.coins;
    onboarding.tapMain(NOW);
    expect(onboarding.getSnapshot().save.economy.coins).toBe(coins);

    const { store } = seedStore();
    forceRuntime(store, { adSession: adSession() });
    const before = store.getSnapshot();
    store.tapMain(NOW);
    store.buy(0, 1, NOW);
    expect(store.getSnapshot().save).toBe(before.save);
    expect(store.getSnapshot().runtime).toBe(before.runtime);
  });
});

describe('relocation', () => {
  it('opens only when ready, cancels without change, and relocates on confirm', () => {
    const { store } = seedStore({ economy: { cityLifetimeCoins: 20_000_000_000 } });
    const before = store.getSnapshot().save;

    store.openRelocation(NOW);
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'relocation' });
    store.cancelModal(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().save).toBe(before);

    store.openRelocation(NOW);
    store.confirmRelocation(NOW);
    const after = store.getSnapshot().save;
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(after.economy.relocationCount).toBe(1);
    expect(after.economy.permanentBonusPct).toBe(25);
    expect(after.economy.coins).toBe(0);
    expect(
      store.getSnapshot().runtime.toasts.some(
        (toast) => toast.message === 'Relocated to Amberfield (+25% permanent income)',
      ),
    ).toBe(true);

    // No modal, so a second confirm is ignored.
    const settled = store.getSnapshot().save;
    store.confirmRelocation(NOW);
    expect(store.getSnapshot().save).toBe(settled);
  });

  it('ignores openRelocation when not ready', () => {
    const { store } = seedStore();
    store.openRelocation(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
  });
});

describe('autosave and persistence', () => {
  it('throttles changes into one autosave after autosaveMs', () => {
    const { store, mem } = seedStore();

    store.tapMain(NOW);
    clock += 1000;
    store.tapMain(clock);
    vi.advanceTimersByTime(1000);
    expect(mem.writes).toHaveLength(0);
    vi.advanceTimersByTime(1000);
    expect(mem.writes).toHaveLength(1);
  });

  it('flushes immediately and cancels the pending autosave', () => {
    const { store, mem } = seedStore();

    store.tapMain(NOW);
    expect(store.flushSave(NOW)).toBe(true);
    expect(mem.writes).toHaveLength(1);
    vi.advanceTimersByTime(5000);
    expect(mem.writes).toHaveLength(1);
  });

  it('retries failed writes with the latest state and clears the banner on success', () => {
    const { store, mem } = seedStore({ economy: { coins: 500 } });
    mem.failNextSaves(1);

    store.buy(0, 1, NOW);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(0);
    expect(store.getSnapshot().runtime.storageBanner).toBe('storage-unavailable');

    // A later change replaces the retry payload.
    store.buy(0, 1, NOW);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(mem.writes[0]?.economy.levels[0]).toBe(2);
    expect(store.getSnapshot().runtime.storageBanner).toBeNull();
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe('Saving restored');
  });
});

describe('offline simulation', () => {
  it('simulates eight hours, pauses the world, and collects exactly once', () => {
    const { store, mem } = seedStore({
      economy: { levels: [1, 0, 0, 0, 0, 0] },
      boost: { remainingMs: 60_000, cooldownMs: 10_000 },
    });
    const departureLastSeen = store.getSnapshot().save.meta.lastSeenAt;

    store.simulateEightHours(NOW);
    const haul = store.getSnapshot().runtime.pendingOffline;
    expect(haul?.kind).toBe('simulated');
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'offline', haul });
    expect(store.getSnapshot().save.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(store.getSnapshot().save.meta.lastSeenAt).toBe(departureLastSeen);

    expect(store.flushSave(NOW)).toBe(true);
    expect(mem.writes).toHaveLength(0);

    clock += 1000;
    store.tick(clock);
    expect(store.getSnapshot().save.economy.coins).toBe(0);

    store.collectOffline(clock);
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(haul?.totalCoins ?? 0);
    expect(store.getSnapshot().save.meta.lastSeenAt).toBe(departureLastSeen);
    expect(mem.writes).toHaveLength(1);

    store.collectOffline(clock);
    expect(mem.writes).toHaveLength(1);
  });
});

describe('new game', () => {
  it('resets everything except settings, cancels timers, and persists only the new save', () => {
    const seeded = makeSave(NOW, {
      meta: { seed: 1234 },
      settings: { sfx: false, music: true, reduceMotion: true },
      economy: { coins: 500, levels: [5, 0, 0, 0, 0, 0] },
      rp: {
        nextEntryId: 3,
        entries: [
          { id: 1, at: NOW, type: 'ad', amount: 10, source: 'ad:x' },
          { id: 2, at: NOW, type: 'engagement', amount: 5, source: 'streak:x' },
        ],
      },
      staff: { unlockedIds: ['cashier'] },
      achievements: { claimedIds: ['sprint-first-win'] },
      sprint: { stage: 2, roundsPlayed: 4 },
    });
    const mem = memoryStorage(serializeSave(seeded));
    const store = createStore({ storage: mem.storage });

    store.claimStreak(NOW); // creates a toast + pending autosave
    store.openNewGame(NOW);
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'new-game' });
    store.confirmNewGame(NOW);

    const after = store.getSnapshot();
    expect(after.save.meta.seed).toBe(777);
    expect(after.save.settings).toEqual({ sfx: false, music: true, reduceMotion: true });
    expect(after.save.economy.coins).toBe(0);
    expect(after.save.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
    expect(after.save.rp).toEqual({ nextEntryId: 1, entries: [] });
    expect(after.save.staff.unlockedIds).toEqual([]);
    expect(after.save.achievements.claimedIds).toEqual([]);
    expect(after.save.sprint.wins).toBe(0);
    expect(after.save.daily.claimedTemplateIds).toEqual([]);
    expect(after.runtime.modal).toEqual({ kind: 'onboarding', replay: false });
    expect(after.runtime.tab).toBe('home');
    expect(after.runtime.simSpeed).toBe(1);
    expect(after.runtime.toasts).toEqual([]);

    expect(mem.writes).toHaveLength(1);
    expect(mem.writes[0]?.meta.seed).toBe(777);
    vi.advanceTimersByTime(5000);
    expect(mem.writes).toHaveLength(1);
  });
});

describe('claims', () => {
  it('claims a daily goal once with an RP entry and toast', () => {
    const { store } = seedStore({ daily: { counters: { taps: 10 } } });
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    store.claimGoal('taps', NOW);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
    expect(store.getSnapshot().save.rp.entries[0]?.amount).toBe(5);
    expect(events.filter((event) => event.type === 'rpClaimed')).toHaveLength(1);
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe('+5 Preview RP claimed');

    store.claimGoal('taps', NOW);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
    expect(events.filter((event) => event.type === 'rpClaimed')).toHaveLength(1);
  });

  it('claims the streak once', () => {
    const { store } = seedStore();

    store.claimStreak(NOW);
    expect(store.getSnapshot().save.streak.lastClaimDate).toBe(localDateKey(NOW));
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);

    store.claimStreak(NOW);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
  });

  it('claims a staff set once', () => {
    const { store } = seedStore({ staff: { unlockedIds: ['cashier', 'baker', 'packer'] } });
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    store.claimStaffSet('street-crew', NOW);
    expect(store.getSnapshot().save.rp.entries[0]?.amount).toBe(25);
    expect(events.filter((event) => event.type === 'staffSetClaimed')).toHaveLength(1);
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe(
      'Street Crew bonus claimed: +25 Preview RP',
    );

    store.claimStaffSet('street-crew', NOW);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
    expect(events.filter((event) => event.type === 'staffSetClaimed')).toHaveLength(1);
  });

  it('claims an achievement once', () => {
    const { store } = seedStore({ sprint: { wins: 1 } });
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    store.claimAchievement('sprint-first-win', NOW);
    expect(store.getSnapshot().save.rp.entries[0]?.amount).toBe(20);
    expect(events.filter((event) => event.type === 'achievementClaimed')).toHaveLength(1);
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe(
      'First Win claimed: +20 Preview RP',
    );

    store.claimAchievement('sprint-first-win', NOW);
    expect(store.getSnapshot().save.rp.entries).toHaveLength(1);
    expect(events.filter((event) => event.type === 'achievementClaimed')).toHaveLength(1);
  });

  it('caps toasts at four and expires them after the TTL', () => {
    const { store } = seedStore({
      daily: { counters: { taps: 10, coinsEarned: 100, adsWatched: 3 } },
      staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
      sprint: { wins: 1 },
    });

    store.claimGoal('taps', NOW);
    store.claimGoal('earn_coins', NOW);
    store.claimGoal('watch_ads', NOW);
    store.claimStreak(NOW);
    store.claimStaffSet('street-crew', NOW);
    store.claimAchievement('sprint-first-win', NOW);

    expect(store.getSnapshot().runtime.toasts).toHaveLength(4);
    expect(store.getSnapshot().runtime.toasts.at(-1)?.message).toBe(
      'First Win claimed: +20 Preview RP',
    );

    store.flushSave(NOW); // cancel the autosave timer so only toast timers remain
    expect(vi.getTimerCount()).toBe(4);
    vi.advanceTimersByTime(3500);
    expect(store.getSnapshot().runtime.toasts).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('settings and runtime', () => {
  it('persists settings immediately', () => {
    const { store, mem } = seedStore();

    store.updateSettings({ sfx: false }, NOW);
    expect(store.getSnapshot().save.settings.sfx).toBe(false);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toContain('"sfx":false');

    store.updateSettings({ music: false, reduceMotion: true }, NOW);
    expect(store.getSnapshot().save.settings).toEqual({
      sfx: false,
      music: false,
      reduceMotion: true,
    });
    expect(mem.writes).toHaveLength(2);
  });

  it('updates and persists cosmetic avatar selections without touching progression', () => {
    const { store } = seedStore();
    const before = store.getSnapshot().save.economy;
    store.updateAvatar({ hairstyle: 'hair_braids', outfit: 'outfit_overalls' }, NOW);
    expect(store.getSnapshot().save.avatar).toMatchObject({
      hairstyle: 'hair_braids',
      outfit: 'outfit_overalls',
    });
    expect(store.getSnapshot().save.economy).toEqual(before);
    store.updateAvatar({ hairstyle: 'not-a-real-style' as never }, NOW);
    expect(store.getSnapshot().save.avatar.hairstyle).toBe('hair_short');
  });

  it('validates runtime-only setters and notifies subscribers', () => {
    const { store } = seedStore();
    let notifications = 0;
    const unsubscribe = store.subscribe(() => {
      notifications += 1;
    });
    const before = store.getSnapshot();

    store.setTab('daily');
    expect(store.getSnapshot().runtime.tab).toBe('daily');
    expect(store.getSnapshot()).not.toBe(before);
    expect(notifications).toBe(1);

    store.setTab('daily'); // unchanged: no notify
    expect(notifications).toBe(1);
    store.setTab('bogus' as never);
    expect(store.getSnapshot().runtime.tab).toBe('daily');

    store.setSimSpeed(10);
    expect(store.getSnapshot().runtime.simSpeed).toBe(10);
    store.setSimSpeed(50 as SimSpeed);
    expect(store.getSnapshot().runtime.simSpeed).toBe(10);

    store.setCrewSegment('achievements');
    expect(store.getSnapshot().runtime.crewSegment).toBe('achievements');

    unsubscribe();
    store.setTab('more');
    expect(notifications).toBe(3);
  });
});

describe('onboarding and modals', () => {
  it('finishes first-run onboarding and autosaves; mismatched replay calls are ignored', () => {
    const mem = memoryStorage();
    const store = createStore({ storage: mem.storage });

    store.completeOnboarding(true, NOW); // modal is not a replay
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: false });

    store.completeOnboarding(false, NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().save.onboarding.completed).toBe(true);

    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
  });

  it('replays onboarding read-only', () => {
    const { store, mem } = seedStore();
    const before = store.getSnapshot().save;

    store.replayOnboarding();
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: true });

    store.completeOnboarding(true, NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().save).toBe(before);

    vi.advanceTimersByTime(5000);
    expect(mem.writes).toHaveLength(0);
  });

  it('cancels only dismissible modals', () => {
    const { store } = seedStore({ economy: { cityLifetimeCoins: 20_000_000_000 } });

    store.openRelocation(NOW);
    store.cancelModal(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();

    forceRuntime(store, { modal: { kind: 'offline', haul: offlineHaul() } });
    store.cancelModal(NOW);
    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');

    forceRuntime(store, { modal: { kind: 'onboarding', replay: false } });
    store.cancelModal(NOW);
    expect(store.getSnapshot().runtime.modal?.kind).toBe('onboarding');

    forceRuntime(store, { modal: { kind: 'onboarding', replay: true } });
    store.cancelModal(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
  });

  it('handles Escape for ads, pause, modals and sprint', () => {
    const cancel = vi.fn();
    const adProvider: RewardAdProvider & {
      cancel: () => void;
      subscribe: () => () => void;
      getOverlaySnapshot: () => { visible: boolean; ticketId: string | null; durationMs: number; endsAt: number };
    } = {
      playAd: () => Promise.resolve('completed'),
      cancel,
      subscribe: () => () => undefined,
      getOverlaySnapshot: () => ({ visible: false, ticketId: null, durationMs: 0, endsAt: 0 }),
    };
    const store = createStore({
      storage: memoryStorage(serializeSave(makeSave(NOW))).storage,
      adProvider,
    });

    forceRuntime(store, { adSession: adSession() });
    store.handleEscape(NOW);
    expect(cancel).toHaveBeenCalledTimes(1);

    const run = startSprintRun(1);
    forceRuntime(store, {
      adSession: null,
      sprint: { ...run, phase: 'paused' },
      modal: { kind: 'pause' },
    });
    store.handleEscape(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().runtime.sprint?.phase).toBe('playing');

    forceRuntime(store, { sprint: { ...run, phase: 'playing' } });
    store.handleEscape(NOW);
    expect(store.getSnapshot().runtime.sprint?.phase).toBe('paused');
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });

    forceRuntime(store, { sprint: null, modal: { kind: 'relocation' } });
    store.handleEscape(NOW);
    expect(store.getSnapshot().runtime.modal).toBeNull();

    forceRuntime(store, { modal: { kind: 'offline', haul: offlineHaul() } });
    store.handleEscape(NOW);
    expect(store.getSnapshot().runtime.modal?.kind).toBe('offline');
  });

  it('exposes the Telegram back decision table', () => {
    const { store } = seedStore();
    const haul = offlineHaul();

    expect(store.getBackDecision()).toEqual({ visible: false, action: null });

    store.setTab('daily');
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'return-upgrades' });

    forceRuntime(store, { modal: { kind: 'relocation' } });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'dismiss-modal' });
    forceRuntime(store, { modal: { kind: 'new-game' } });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'dismiss-modal' });
    forceRuntime(store, { modal: { kind: 'onboarding', replay: true } });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'dismiss-modal' });

    forceRuntime(store, { modal: { kind: 'onboarding', replay: false } });
    expect(store.getBackDecision()).toEqual({ visible: false, action: null });
    forceRuntime(store, { modal: { kind: 'offline', haul } });
    expect(store.getBackDecision()).toEqual({ visible: false, action: null });

    forceRuntime(store, { modal: { kind: 'pause' } });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'resume-pause' });

    forceRuntime(store, { modal: null, sprint: { ...startSprintRun(1), phase: 'playing' } });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'pause' });
    for (const phase of ['round_intro', 'round_clear', 'won', 'lost', 'paused'] as const) {
      forceRuntime(store, { sprint: { ...startSprintRun(1), phase } });
      expect(store.getBackDecision()).toEqual({ visible: false, action: null });
    }

    forceRuntime(store, { sprint: null, adSession: adSession() });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'cancel-ad' });
  });
});

describe('sprint guards', () => {
  it('ignores every non-sprint action while a sprint run exists', () => {
    const { store, mem } = seedStore({ economy: { coins: 500 } });
    forceRuntime(store, { sprint: startSprintRun(1) });
    const before = store.getSnapshot();
    const events: GameEvent[] = [];
    store.subscribeEvents((event) => events.push(event));

    store.tapMain(NOW);
    store.buy(0, 1, NOW);
    store.openRelocation(NOW);
    store.confirmRelocation(NOW);
    store.openNewGame(NOW);
    store.confirmNewGame(NOW);
    store.simulateEightHours(NOW);
    store.claimGoal('taps', NOW);
    store.claimStreak(NOW);
    store.claimStaffSet('street-crew', NOW);
    store.claimAchievement('sprint-first-win', NOW);
    store.updateSettings({ sfx: false }, NOW);
    store.markTipSeen('tap-hint', NOW);
    store.completeOnboarding(false, NOW);
    store.replayOnboarding();
    store.setTab('daily');
    store.setCrewSegment('achievements');
    store.setSimSpeed(10);
    store.cancelModal(NOW);

    expect(store.getSnapshot().save).toBe(before.save);
    expect(store.getSnapshot().runtime).toBe(before.runtime);
    expect(events).toEqual([]);
    expect(mem.writes).toHaveLength(0);

    // flushSave stays callable during a run.
    expect(store.flushSave(NOW)).toBe(true);
    expect(mem.writes).toHaveLength(1);
  });

  it('still collects a pending offline haul over a paused sprint and restores pause', () => {
    const departure = makeSave(NOW - 120_000, {
      economy: { levels: [1, 0, 0, 0, 0, 0] },
    });
    const mem = memoryStorage(serializeSave(departure));
    const store = createStore({ storage: mem.storage });
    forceRuntime(store, { sprint: { ...startSprintRun(1), phase: 'paused' } });

    store.collectOffline(NOW);
    expect(store.getSnapshot().runtime.pendingOffline).toBeNull();
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'pause' });
    expect(store.getSnapshot().runtime.sprint?.phase).toBe('paused');
    expect(store.getSnapshot().save.economy.coins).toBeCloseTo(60);
  });
});
