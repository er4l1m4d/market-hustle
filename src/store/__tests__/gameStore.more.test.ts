/**
 * Store-level More navigation: More sub-views, story reads, back decisions,
 * Escape precedence and New Game resets.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeasonState, seasonIndexForDay } from '../../game/season';
import { serializeSave } from '../../game/save';
import { startSprintRun } from '../../game/sprint';
import { storyStatus } from '../../game/story';
import type { GameEvent, GameSnapshot, RuntimeState } from '../../game/types';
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

function forceRuntime(store: GameStore, patch: Partial<RuntimeState>): void {
  const internal = store as unknown as { runtime: RuntimeState; snapshot: GameSnapshot };
  internal.runtime = { ...internal.runtime, ...patch };
  internal.snapshot = { save: internal.snapshot.save, runtime: internal.runtime };
}

function collectEvents(store: GameStore): GameEvent[] {
  const events: GameEvent[] = [];
  store.subscribeEvents((event) => events.push(event));
  return events;
}

// --- Runtime defaults and More navigation ---------------------------------

describe('More navigation', () => {
  it('starts at the More hub with no selected story chapter', () => {
    const store = createStore({ storage: memoryStorage().storage });
    const runtime = store.getSnapshot().runtime;
    expect(runtime.moreView).toBe('hub');
    expect(runtime.storyChapterId).toBeNull();
  });

  it('returns from a More sub-view to the hub on back and stays silent at the hub', () => {
    const { store } = seedStore();
    store.setTab('more');
    store.openMoreView('story', clock);
    expect(store.getSnapshot().runtime.moreView).toBe('story');
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'return-more-hub' });

    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.closeMoreView();
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(store.getSnapshot().runtime.tab).toBe('more');
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'return-upgrades' });
    expect(notifications).toBe(1);

    store.closeMoreView();
    expect(notifications).toBe(1);
  });

  it('opens each More sub-view, clears any chapter, and Escape returns to the hub', () => {
    const { store } = seedStore();
    store.setTab('more');
    const views = ['season', 'rankings', 'preview-tools', 'settings'] as const;

    for (const view of views) {
      store.openStoryChapter('empty_pocket', clock);
      expect(store.getSnapshot().runtime.storyChapterId).toBe('empty_pocket');

      store.openMoreView(view, clock);
      expect(store.getSnapshot().runtime.moreView).toBe(view);
      expect(store.getSnapshot().runtime.storyChapterId).toBeNull();

      store.handleEscape(clock);
      expect(store.getSnapshot().runtime.moreView).toBe('hub');
      expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
      expect(store.getSnapshot().runtime.tab).toBe('more');
    }
  });

  it('ignores openMoreView when the More tab is not active', () => {
    const { store, mem } = seedStore();
    const before = store.getSnapshot();
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.openMoreView('rankings', clock);

    expect(store.getSnapshot()).toBe(before);
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(notifications).toBe(0);
    expect(mem.writes).toHaveLength(0);
  });

  it('keeps modal back decisions and Escape dismissal ahead of a More sub-view', () => {
    const { store } = seedStore({ economy: { cityLifetimeCoins: 20_000_000_000 } });
    store.setTab('more');
    store.openMoreView('settings', clock);
    store.openRelocation(clock);

    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'relocation' });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'dismiss-modal' });

    store.handleEscape(clock);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().runtime.moreView).toBe('settings');

    store.handleEscape(clock);
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.tab).toBe('more');

    // Onboarding replay follows the same precedence.
    store.openMoreView('rankings', clock);
    store.replayOnboarding();
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: true });
    expect(store.getBackDecision()).toEqual({ visible: true, action: 'dismiss-modal' });

    store.handleEscape(clock);
    expect(store.getSnapshot().runtime.modal).toBeNull();
    expect(store.getSnapshot().runtime.moreView).toBe('rankings');

    store.handleEscape(clock);
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
  });
});

// --- Story reads ----------------------------------------------------------

describe('story chapter reads', () => {
  it('opens an unlocked chapter once, autosaves, and reopens it without new events', () => {
    const { store, mem } = seedStore({ staff: { unlockedIds: ['cashier'] } });
    store.setTab('more');
    const events = collectEvents(store);

    store.openStoryChapter('first_hire', clock);

    let snap = store.getSnapshot();
    expect(snap.runtime.moreView).toBe('chapter');
    expect(snap.runtime.storyChapterId).toBe('first_hire');
    expect(snap.save.story.readIds).toEqual(['first_hire']);
    expect(events).toEqual([{ type: 'chapterRead', chapterId: 'first_hire' }]);
    expect(mem.writes).toHaveLength(0);
    vi.advanceTimersByTime(2000);
    expect(mem.writes).toHaveLength(1);
    expect(mem.raw()).toBe(serializeSave(store.getSnapshot().save));

    // Calling again keeps the view open and emits nothing.
    store.openStoryChapter('first_hire', clock);
    snap = store.getSnapshot();
    expect(snap.runtime.moreView).toBe('chapter');
    expect(snap.runtime.storyChapterId).toBe('first_hire');
    expect(snap.save.story.readIds).toEqual(['first_hire']);
    expect(events).toHaveLength(1);
    expect(mem.writes).toHaveLength(1);

    // Already-read chapter after returning to the list opens without events.
    store.openMoreView('story', clock);
    expect(store.getSnapshot().runtime.moreView).toBe('story');
    store.openStoryChapter('first_hire', clock);
    snap = store.getSnapshot();
    expect(snap.runtime.moreView).toBe('chapter');
    expect(snap.runtime.storyChapterId).toBe('first_hire');
    expect(snap.save.story.readIds).toEqual(['first_hire']);
    expect(events).toHaveLength(1);
  });

  it('refuses a locked chapter without touching state, runtime, events or subscribers', () => {
    const { store, mem } = seedStore();
    store.setTab('more');
    const before = store.getSnapshot();
    const events = collectEvents(store);
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.openStoryChapter('first_hire', clock);

    expect(store.getSnapshot()).toBe(before);
    expect(store.getSnapshot().save.story.readIds).toEqual([]);
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(events).toEqual([]);
    expect(notifications).toBe(0);
    expect(mem.writes).toHaveLength(0);
  });

  it('ignores openStoryChapter when the More tab is not active', () => {
    const { store, mem } = seedStore();
    const before = store.getSnapshot();
    const events = collectEvents(store);
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.openStoryChapter('empty_pocket', clock);

    expect(store.getSnapshot()).toBe(before);
    expect(store.getSnapshot().save.story.readIds).toEqual([]);
    expect(events).toEqual([]);
    expect(notifications).toBe(0);
    expect(mem.writes).toHaveLength(0);
  });

  it('ignores More views and story opens while a sprint run is active', () => {
    const { store, mem } = seedStore();
    forceRuntime(store, { tab: 'more', sprint: startSprintRun(1) });
    const before = store.getSnapshot();
    const events = collectEvents(store);
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.openMoreView('story', clock);
    store.openStoryChapter('empty_pocket', clock);
    store.closeMoreView();

    expect(store.getSnapshot()).toBe(before);
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().save.story.readIds).toEqual([]);
    expect(events).toEqual([]);
    expect(notifications).toBe(0);
    expect(mem.writes).toHaveLength(0);
  });
});

// --- Tab resets -----------------------------------------------------------

describe('setTab resets', () => {
  it('resets More sub-view state when switching tabs and on same-tab More presses', () => {
    const { store } = seedStore();
    let notifications = 0;
    store.subscribe(() => {
      notifications += 1;
    });

    store.setTab('more');
    store.openMoreView('season', clock);
    expect(store.getSnapshot().runtime.moreView).toBe('season');

    notifications = 0;
    store.setTab('daily');
    expect(store.getSnapshot().runtime.tab).toBe('daily');
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(notifications).toBe(1);

    // Already on daily: no notify.
    notifications = 0;
    store.setTab('daily');
    expect(notifications).toBe(0);

    // Approaching More from another tab clears any stale sub-view state.
    forceRuntime(store, { tab: 'upgrades', moreView: 'season', storyChapterId: 'first_hire' });
    notifications = 0;
    store.setTab('more');
    expect(store.getSnapshot().runtime.tab).toBe('more');
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(notifications).toBe(1);

    // Same-tab More press while in a sub-view resets to hub and notifies.
    store.openMoreView('season', clock);
    notifications = 0;
    store.setTab('more');
    expect(store.getSnapshot().runtime.moreView).toBe('hub');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(notifications).toBe(1);

    // Same-tab More press at the hub does not notify.
    notifications = 0;
    store.setTab('more');
    expect(notifications).toBe(0);

    // A lingering chapter selection also resets on a same-tab More press.
    forceRuntime(store, { tab: 'more', moreView: 'hub', storyChapterId: 'empty_pocket' });
    notifications = 0;
    store.setTab('more');
    expect(store.getSnapshot().runtime.storyChapterId).toBeNull();
    expect(notifications).toBe(1);
  });
});

// --- New Game -------------------------------------------------------------

describe('New Game', () => {
  it('resets More navigation, story reads and season progress while keeping settings', () => {
    const i = seasonIndexForDay(clock);
    const seeded = makeSave(clock, {
      settings: { sfx: false, music: true, reduceMotion: true },
      season: {
        ...createSeasonState(i),
        points: 60,
        claimedGoalIds: ['daily_goals'],
        claimedTierIds: ['tier_20'],
        history: [{ seasonIndex: 0, points: 10, rank: 2, rewardRp: 60 }],
      },
      rp: {
        nextEntryId: 2,
        entries: [
          {
            id: 1,
            at: clock,
            type: 'engagement',
            amount: 10,
            source: 'Season 1 goal daily_goals',
          },
        ],
      },
    });
    const mem = memoryStorage(serializeSave(seeded));
    const store = createStore({ storage: mem.storage });

    store.setTab('more');
    store.openStoryChapter('empty_pocket', clock);
    expect(store.getSnapshot().save.story.readIds).toEqual(['empty_pocket']);
    store.openMoreView('settings', clock);
    expect(store.getSnapshot().runtime.moreView).toBe('settings');

    store.openNewGame(clock);
    expect(store.getSnapshot().runtime.modal).toEqual({ kind: 'new-game' });
    store.confirmNewGame(clock);

    const after = store.getSnapshot();
    expect(after.runtime.moreView).toBe('hub');
    expect(after.runtime.storyChapterId).toBeNull();
    expect(after.runtime.tab).toBe('upgrades');
    expect(after.save.story.readIds).toEqual([]);
    expect(after.save.season).toEqual(createSeasonState(seasonIndexForDay(clock)));
    expect(after.save.season.history).toEqual([]);
    expect(storyStatus(after.save)[0]?.isNew).toBe(true);
    expect(after.save.settings).toEqual({ sfx: false, music: true, reduceMotion: true });
    expect(after.save.rp).toEqual({ nextEntryId: 1, entries: [] });
    expect(mem.writes).toHaveLength(1);
  });
});
