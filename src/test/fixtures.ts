/**
 * Shared test fixtures for the pure game core.
 *
 * `makeSave` builds a complete, valid SaveV1 without depending on the store,
 * save loader or daily-goal roller, so core tests stay deterministic.
 */

import { createElement, type ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import type { RewardAdProvider } from '../ads/RewardAdProvider';
import { localDateKey } from '../game/calendar';
import { DEFAULT_AVATAR } from '../game/avatar';
import { createSeasonState, seasonIndexForDay } from '../game/season';
import { parseSave, serializeSave } from '../game/save';
import type { DailyGoal, SaveV1 } from '../game/types';
import { createGameStore, type GameStore } from '../store/gameStore';
import type { SaveStorage } from '../store/saveStorage';
import { GameStoreContext } from '../store/useGame';

/** Recursive partial: plain objects merge, arrays and primitives replace. */
export type DeepPartial<T> = T extends readonly unknown[]
  ? T
  : T extends object
    ? { [K in keyof T]?: DeepPartial<T[K]> }
    : T;

export type DeepPartialSave = DeepPartial<SaveV1>;

const DEFAULT_GOALS: readonly DailyGoal[] = [
  { templateId: 'taps', target: 10, difficulty: 'Easy', baseRp: 5, rp: 5 },
  { templateId: 'earn_coins', target: 100, difficulty: 'Medium', baseRp: 8, rp: 8 },
  { templateId: 'watch_ads', target: 3, difficulty: 'Easy', baseRp: 5, rp: 5 },
];

function mergeValue(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return base;
  if (Array.isArray(base) || Array.isArray(patch)) return patch;
  if (base !== null && typeof base === 'object' && patch !== null && typeof patch === 'object') {
    const merged: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
      merged[key] = mergeValue(merged[key], value);
    }
    return merged;
  }
  return patch;
}

/** A valid SaveV1 at `now`, deep-merged with `overrides`. */
export function makeSave(now: number, overrides: DeepPartialSave = {}): SaveV1 {
  const dayKey = localDateKey(now);
  const base: SaveV1 = {
    version: 1,
    meta: { seed: 1234, createdAt: now, lastSeenAt: now, lastSavedAt: now },
    onboarding: { completed: true, tipsSeen: [] },
    avatar: DEFAULT_AVATAR,
    settings: { sfx: true, music: true, reduceMotion: false },
    economy: {
      coins: 0,
      levels: [0, 0, 0, 0, 0, 0],
      deals: [0, 0, 0, 0, 0, 0],
      relocationCount: 0,
      cityLifetimeCoins: 0,
      permanentBonusPct: 0,
      lifetimeCoinsEarned: 0,
      counters: { taps: 0, levelsBought: 0, adsWatched: 0, offlineHauls: 0 },
      bestLevelByTier: [0, 0, 0, 0, 0, 0],
    },
    boost: { remainingMs: 0, cooldownMs: 0 },
    ads: { dayKey, watchedToday: 0 },
    rp: { nextEntryId: 1, entries: [] },
    daily: {
      dayKey,
      bracketAtRoll: 0,
      goals: DEFAULT_GOALS.map((goal) => ({ ...goal })),
      counters: {
        taps: 0,
        levelsBought: 0,
        coinsEarned: 0,
        adsWatched: 0,
        offlineHauls: 0,
        boostMs: 0,
        sprintRounds: 0,
        sprintWins: 0,
      },
      claimedTemplateIds: [],
    },
    streak: { lastClaimDate: null, cycleDay: 1 },
    sprint: { stage: 1, wins: 0, roundsPlayed: 0, bestScore: 0, winningDays: [] },
    staff: { unlockedIds: [], claimedSetIds: [] },
    achievements: { claimedIds: [] },
    story: { readIds: [] },
    season: createSeasonState(seasonIndexForDay(now)),
  };

  return mergeValue(base, overrides) as SaveV1;
}

export interface MemoryStorageHandle {
  storage: SaveStorage;
  /** Current stored text, or null when nothing has been written. */
  raw: () => string | null;
  /** Every successfully persisted save, in order (a call log). */
  writes: SaveV1[];
  setRaw: (value: string | null) => void;
  /** Make the next `count` save calls fail (returns false) before recovering. */
  failNextSaves: (count: number) => void;
}

/**
 * In-memory SaveStorage that mirrors LocalSaveStorage: missing raw text loads
 * fresh, unparseable text reports `corrupt-reset`, and writes replace the raw
 * snapshot. `writes` records successful saves so tests can assert exact calls.
 */
export function memoryStorage(seedRaw: string | null = null): MemoryStorageHandle {
  let raw = seedRaw;
  const writes: SaveV1[] = [];
  let pendingFailures = 0;

  const storage: SaveStorage = {
    load(now, makeFresh) {
      if (raw === null) return { save: makeFresh(), notice: null };
      const parsed = parseSave(raw, now);
      if (parsed.ok) return { save: parsed.save, notice: null };
      return { save: makeFresh(), notice: 'corrupt-reset' };
    },
    save(save) {
      if (pendingFailures > 0) {
        pendingFailures -= 1;
        return false;
      }
      raw = serializeSave(save);
      writes.push(save);
      return true;
    },
  };

  return {
    storage,
    raw: () => raw,
    writes,
    setRaw: (value) => {
      raw = value;
    },
    failNextSaves: (count) => {
      pendingFailures += count;
    },
  };
}

// --- Store / render helpers (Task 17+) -------------------------------------
//
// `createTestStore` returns `{ store, storage, memory, clock }`:
// - `store`: a real `createGameStore` wired to in-memory storage and a
//   controllable clock (or the caller's own `now`/`storage` overrides).
// - `storage`: the `SaveStorage` in use by the store.
// - `memory`: the `memoryStorage()` handle when one was created internally
//   (null when the caller supplied their own `storage`); use it to assert
//   `writes`/`raw()` or to call `failNextSaves`.
// - `clock`: mutable clock starting at `opts.now` (number), or at the seed
//   save's `lastSeenAt`, or at `DEFAULT_TEST_NOW`. `clock.set(t)` jumps and
//   `clock.advance(ms)` moves forward; `clock.now()` is what the store reads.
//   When `opts.now` is a function it is used verbatim and `set`/`advance`
//   only move the internal fallback (they do not affect the store).
//
// Seed precedence: explicit `storage` > `seedRaw` > `save` > fresh empty
// storage (store creates a fresh save). `renderWithStore(ui, store)` wraps
// `GameStoreContext.Provider` around `ui` and forwards the RTL render result;
// later tasks should reuse both helpers instead of hand-rolling providers.

/** Fixed local-noon instant used when a test store gets no explicit clock. */
export const DEFAULT_TEST_NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

export interface TestClock {
  now: () => number;
  set: (time: number) => void;
  advance: (ms: number) => void;
}

export interface CreateTestStoreOptions {
  save?: SaveV1;
  seedRaw?: string | null;
  storage?: SaveStorage;
  adProvider?: RewardAdProvider;
  now?: number | (() => number);
  makeSeed?: () => number;
  prefersReducedMotion?: () => boolean;
  tickIntervalMs?: number;
  autosaveMs?: number;
  toastTtlMs?: number;
}

export interface TestStoreHandle {
  store: GameStore;
  storage: SaveStorage;
  memory: MemoryStorageHandle | null;
  clock: TestClock;
}

export function createTestStore(opts: CreateTestStoreOptions = {}): TestStoreHandle {
  let current =
    typeof opts.now === 'number'
      ? opts.now
      : (opts.save?.meta.lastSeenAt ?? DEFAULT_TEST_NOW);
  const clock: TestClock = {
    now: () => current,
    set: (time) => {
      current = time;
    },
    advance: (ms) => {
      current += ms;
    },
  };

  let memory: MemoryStorageHandle | null = null;
  let storage: SaveStorage;
  if (opts.storage !== undefined) {
    storage = opts.storage;
  } else if (opts.seedRaw !== undefined) {
    memory = memoryStorage(opts.seedRaw);
    storage = memory.storage;
  } else if (opts.save !== undefined) {
    memory = memoryStorage(serializeSave(opts.save));
    storage = memory.storage;
  } else {
    memory = memoryStorage();
    storage = memory.storage;
  }

  const storeDeps: Parameters<typeof createGameStore>[0] = {
    storage,
    now: typeof opts.now === 'function' ? opts.now : clock.now,
    makeSeed: opts.makeSeed ?? (() => 777),
    prefersReducedMotion: opts.prefersReducedMotion ?? (() => false),
  };
  if (opts.adProvider !== undefined) storeDeps.adProvider = opts.adProvider;
  if (opts.tickIntervalMs !== undefined) storeDeps.tickIntervalMs = opts.tickIntervalMs;
  if (opts.autosaveMs !== undefined) storeDeps.autosaveMs = opts.autosaveMs;
  if (opts.toastTtlMs !== undefined) storeDeps.toastTtlMs = opts.toastTtlMs;

  const store = createGameStore(storeDeps);
  return { store, storage, memory, clock };
}

/** Render `ui` inside a `GameStoreContext.Provider` bound to `store`. */
export function renderWithStore(ui: ReactElement, store: GameStore): RenderResult {
  return render(createElement(GameStoreContext.Provider, { value: store }, ui));
}
