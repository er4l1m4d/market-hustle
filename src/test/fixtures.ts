/**
 * Shared test fixtures for the pure game core.
 *
 * `makeSave` builds a complete, valid SaveV1 without depending on the store,
 * save loader or daily-goal roller, so core tests stay deterministic.
 */

import { localDateKey } from '../game/calendar';
import { parseSave, serializeSave } from '../game/save';
import type { DailyGoal, SaveV1 } from '../game/types';
import type { SaveStorage } from '../store/saveStorage';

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
    settings: { sfx: true, music: true, reduceMotion: false },
    economy: {
      coins: 0,
      levels: [0, 0, 0, 0, 0, 0],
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
