/**
 * Save lifecycle: creation, validation/normalization, serialization and parsing.
 *
 * Pure module: no React, DOM, storage, audio, clock or RNG. Callers pass `now`.
 * `normalizeSave` is total: it never throws and never mutates its input, so a
 * hand-edited or partially written save degrades instead of crashing the game.
 */

import { isValidDateKey, localDateKey } from './calendar';
import { DEFAULT_AVATAR, normalizeAvatar } from './avatar';
import {
  ACHIEVEMENT_DEFS,
  CONSTANTS,
  DAILY_TEMPLATE_DEFS,
  STAFF_DEFS,
  STAFF_SET_DEFS,
} from './config';
import { rollDailyGoals } from './daily';
import {
  SEASON_GOAL_IDS,
  SEASON_HISTORY_LIMIT,
  SEASON_TIER_IDS,
  createSeasonState,
  seasonIndexForDay,
} from './season';
import { STORY_CHAPTER_IDS } from './story';
import type {
  DailyCounters,
  DailyGoal,
  DailyTemplateId,
  Difficulty,
  RpEntry,
  RpEntryType,
  SaveAchievements,
  SaveAds,
  SaveBoost,
  SaveDaily,
  SaveEconomy,
  SaveMeta,
  SaveOnboarding,
  SaveRp,
  SaveSeason,
  SaveSettings,
  SaveSprint,
  SaveStaff,
  SaveStory,
  SaveStreak,
  SaveV1,
  SeasonCounters,
  SeasonHistoryEntry,
} from './types';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'market-hustle:save:v1';
export const CORRUPT_BACKUP_KEY = 'market-hustle:save:corrupt';
export const DEFAULT_REDUCED_MOTION = false;

export interface CreateFreshSaveOptions {
  seed: number;
  settings?: Partial<SaveSettings>;
}

export type ParseSaveFailureReason = 'invalid-json' | 'unsupported-or-unusable';

export type ParseSaveResult =
  | { ok: true; save: SaveV1; repaired: boolean }
  | { ok: false; reason: ParseSaveFailureReason };

// --- Known content ids -----------------------------------------------------

const STAFF_IDS: readonly string[] = STAFF_DEFS.map((def) => def.id);
const STAFF_SET_IDS: readonly string[] = STAFF_SET_DEFS.map((def) => def.id);
const ACHIEVEMENT_IDS: readonly string[] = ACHIEVEMENT_DEFS.map((def) => def.id);
const DAILY_TEMPLATE_IDS: readonly string[] = DAILY_TEMPLATE_DEFS.map((def) => def.id);
const DIFFICULTIES: readonly string[] = ['Easy', 'Medium', 'Hard'];
const RP_TYPES: readonly string[] = ['ad', 'engagement', 'achievement'];
const KNOWN_TIPS: readonly string[] = [
  'tap-hint',
  'unlock-hint',
  'boost-hint',
  'relocation-ready',
];
const UINT32_MAX = 0xffffffff;
const TIER_COUNT = 6;

// --- Small total helpers ---------------------------------------------------

type Rec = Record<string, unknown>;

function isRecord(value: unknown): value is Rec {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNonNeg(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function nonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return fallback;
  return Math.floor(value);
}

function clamp(value: unknown, min: number, max: number, fallback = min): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function boolOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sixLevels(value: unknown): number[] {
  const list = Array.isArray(value) ? value : [];
  return Array.from({ length: TIER_COUNT }, (_, index) => nonNegInt(list[index], 0));
}

function knownDeduped(value: unknown, known: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(known);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !allowed.has(item) || seen.has(item)) continue;
    seen.add(item);
    result.push(item);
  }
  return result;
}

function uniqueSortedDateKeys(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && isValidDateKey(item)) seen.add(item);
  }
  return [...seen].sort();
}

function validDayKeyOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && isValidDateKey(value) ? value : fallback;
}

function zeroDailyCounters(): DailyCounters {
  return {
    taps: 0,
    levelsBought: 0,
    coinsEarned: 0,
    adsWatched: 0,
    offlineHauls: 0,
    boostMs: 0,
    sprintRounds: 0,
    sprintWins: 0,
  };
}

// --- Fresh save ------------------------------------------------------------

/** A brand new save at `now` with the given seed and optional settings. */
export function createFreshSave(now: number, opts: CreateFreshSaveOptions): SaveV1 {
  const dayKey = localDateKey(now);
  const settings: SaveSettings = {
    sfx: opts.settings?.sfx ?? true,
    music: opts.settings?.music ?? true,
    reduceMotion: opts.settings?.reduceMotion ?? DEFAULT_REDUCED_MOTION,
  };

  const base: SaveV1 = {
    version: SAVE_VERSION,
    meta: { seed: opts.seed, createdAt: now, lastSeenAt: now, lastSavedAt: now },
    onboarding: { completed: false, tipsSeen: [] },
    avatar: DEFAULT_AVATAR,
    settings,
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
      goals: [],
      counters: zeroDailyCounters(),
      claimedTemplateIds: [],
    },
    streak: { lastClaimDate: null, cycleDay: 1 },
    sprint: { stage: 1, wins: 0, roundsPlayed: 0, bestScore: 0, winningDays: [] },
    staff: { unlockedIds: [], claimedSetIds: [] },
    achievements: { claimedIds: [] },
    story: { readIds: [] },
    season: createSeasonState(seasonIndexForDay(now)),
  };

  const rolled = rollDailyGoals(base, dayKey);
  return {
    ...base,
    daily: {
      dayKey,
      bracketAtRoll: rolled.bracketAtRoll,
      goals: rolled.goals,
      counters: zeroDailyCounters(),
      claimedTemplateIds: [],
    },
  };
}

/**
 * Fresh save that keeps only the previous settings (sfx/music/reduceMotion)
 * and uses a new seed. Everything else, including the RP ledger, resets.
 */
export function newGameSave(
  previousSettings: SaveSettings,
  now: number,
  newSeed: number,
): SaveV1 {
  return createFreshSave(now, { seed: newSeed, settings: previousSettings });
}

// --- Normalization ---------------------------------------------------------

function normalizeLedgerEntries(value: unknown): RpEntry[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const entries: RpEntry[] = [];

  for (const item of value) {
    if (!isRecord(item)) continue;
    const { id, at, type, amount, source } = item;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) continue;
    if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) continue;
    if (typeof type !== 'string' || !RP_TYPES.includes(type)) continue;
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) continue;
    if (typeof source !== 'string' || source.trim().length === 0) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    entries.push({ id, at, type: type as RpEntryType, amount, source });
  }
  return entries;
}

/** Keep well-formed entries only, newest last, capped to the history limit. */
function seasonHistory(value: unknown): SeasonHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: SeasonHistoryEntry[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const { seasonIndex, points, rank, rewardRp } = item;
    if (
      !Number.isFinite(seasonIndex) ||
      !Number.isFinite(points) ||
      !Number.isFinite(rank) ||
      !Number.isFinite(rewardRp)
    ) {
      continue;
    }
    entries.push({
      seasonIndex: nonNegInt(seasonIndex),
      points: nonNegInt(points),
      rank: Math.max(1, nonNegInt(rank)),
      rewardRp: nonNegInt(rewardRp),
    });
  }
  return entries.slice(-SEASON_HISTORY_LIMIT);
}

/** Exactly three distinct known templates with sane numeric goal fields. */
function validDailyGoals(value: unknown): DailyGoal[] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const seen = new Set<string>();
  const goals: DailyGoal[] = [];

  for (const item of value) {
    if (!isRecord(item)) return null;
    const { templateId, target, difficulty, baseRp, rp } = item;
    if (typeof templateId !== 'string' || !DAILY_TEMPLATE_IDS.includes(templateId)) return null;
    if (seen.has(templateId)) return null;
    if (typeof difficulty !== 'string' || !DIFFICULTIES.includes(difficulty)) return null;
    if (typeof target !== 'number' || !Number.isInteger(target) || target <= 0) return null;
    if (typeof baseRp !== 'number' || !Number.isInteger(baseRp) || baseRp <= 0) return null;
    if (typeof rp !== 'number' || !Number.isInteger(rp) || rp <= 0) return null;
    seen.add(templateId);
    goals.push({
      templateId: templateId as DailyTemplateId,
      target,
      difficulty: difficulty as Difficulty,
      baseRp,
      rp,
    });
  }
  return goals;
}

/**
 * Coerce an arbitrary value into a usable SaveV1, or null when it is not a
 * version-1 save. Totals: no input mutates, no input throws.
 */
export function normalizeSave(raw: unknown, now: number): SaveV1 | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.version !== 'number' || raw.version !== SAVE_VERSION) return null;

  const todayKey = localDateKey(now);

  // Meta -------------------------------------------------------------------
  const metaRaw = isRecord(raw.meta) ? raw.meta : {};
  const seedRaw = metaRaw.seed;
  const seed =
    typeof seedRaw === 'number' &&
    Number.isInteger(seedRaw) &&
    seedRaw >= 0 &&
    seedRaw <= UINT32_MAX
      ? seedRaw
      : 1;
  const meta: SaveMeta = {
    seed,
    createdAt: finiteNonNeg(metaRaw.createdAt, now),
    lastSeenAt: finiteNonNeg(metaRaw.lastSeenAt, now),
    lastSavedAt: finiteNonNeg(metaRaw.lastSavedAt, now),
  };

  // Onboarding -------------------------------------------------------------
  const onboardingRaw = isRecord(raw.onboarding) ? raw.onboarding : {};
  const onboarding: SaveOnboarding = {
    completed: boolOr(onboardingRaw.completed, false),
    tipsSeen: knownDeduped(onboardingRaw.tipsSeen, KNOWN_TIPS),
  };

  // Avatar -----------------------------------------------------------------
  const avatar = normalizeAvatar(raw.avatar);

  // Settings ---------------------------------------------------------------
  const settingsRaw = isRecord(raw.settings) ? raw.settings : {};
  const settings: SaveSettings = {
    sfx: boolOr(settingsRaw.sfx, true),
    music: boolOr(settingsRaw.music, true),
    reduceMotion: boolOr(settingsRaw.reduceMotion, DEFAULT_REDUCED_MOTION),
  };

  // Economy ----------------------------------------------------------------
  const economyRaw = isRecord(raw.economy) ? raw.economy : {};
  const levels = sixLevels(economyRaw.levels);
  const savedBest = sixLevels(economyRaw.bestLevelByTier);
  const countersRaw = isRecord(economyRaw.counters) ? economyRaw.counters : {};
  const economy: SaveEconomy = {
    coins: finiteNonNeg(economyRaw.coins),
    levels,
    deals: sixLevels(economyRaw.deals).map((deal) => (deal > 0 ? 1 : 0)),
    relocationCount: nonNegInt(economyRaw.relocationCount),
    cityLifetimeCoins: finiteNonNeg(economyRaw.cityLifetimeCoins),
    permanentBonusPct: finiteNonNeg(economyRaw.permanentBonusPct),
    lifetimeCoinsEarned: finiteNonNeg(economyRaw.lifetimeCoinsEarned),
    counters: {
      taps: nonNegInt(countersRaw.taps),
      levelsBought: nonNegInt(countersRaw.levelsBought),
      adsWatched: nonNegInt(countersRaw.adsWatched),
      offlineHauls: nonNegInt(countersRaw.offlineHauls),
    },
    bestLevelByTier: levels.map((level, index) => Math.max(savedBest[index] ?? 0, level)),
  };

  // Boost ------------------------------------------------------------------
  const boostRaw = isRecord(raw.boost) ? raw.boost : {};
  const boost: SaveBoost = {
    remainingMs: clamp(boostRaw.remainingMs, 0, CONSTANTS.BOOST_CAP_MS, 0),
    cooldownMs: clamp(boostRaw.cooldownMs, 0, CONSTANTS.BOOST_COOLDOWN_MS, 0),
  };

  // Ads --------------------------------------------------------------------
  const adsRaw = isRecord(raw.ads) ? raw.ads : {};
  const ads: SaveAds = {
    dayKey: validDayKeyOr(adsRaw.dayKey, todayKey),
    watchedToday: Math.floor(
      clamp(adsRaw.watchedToday, 0, CONSTANTS.AD_DAILY_CAP_AFTER_RELOCATION, 0),
    ),
  };

  // RP ledger --------------------------------------------------------------
  const rpRaw = isRecord(raw.rp) ? raw.rp : {};
  const entries = normalizeLedgerEntries(rpRaw.entries);
  const maxEntryId = entries.reduce((max, entry) => Math.max(max, entry.id), 0);
  const storedNextId =
    typeof rpRaw.nextEntryId === 'number' &&
    Number.isInteger(rpRaw.nextEntryId) &&
    rpRaw.nextEntryId > 0
      ? rpRaw.nextEntryId
      : 0;
  const rp: SaveRp = {
    nextEntryId: Math.max(storedNextId, maxEntryId + 1, 1),
    entries,
  };

  // Streak -----------------------------------------------------------------
  const streakRaw = isRecord(raw.streak) ? raw.streak : {};
  const streak: SaveStreak = {
    lastClaimDate:
      typeof streakRaw.lastClaimDate === 'string' && isValidDateKey(streakRaw.lastClaimDate)
        ? streakRaw.lastClaimDate
        : null,
    cycleDay: Math.trunc(clamp(streakRaw.cycleDay, 1, 7, 1)),
  };

  // Sprint -----------------------------------------------------------------
  const sprintRaw = isRecord(raw.sprint) ? raw.sprint : {};
  const sprint: SaveSprint = {
    stage: Math.max(1, nonNegInt(sprintRaw.stage, 1)),
    wins: nonNegInt(sprintRaw.wins),
    roundsPlayed: nonNegInt(sprintRaw.roundsPlayed),
    bestScore: finiteNonNeg(sprintRaw.bestScore),
    winningDays: uniqueSortedDateKeys(sprintRaw.winningDays),
  };

  // Staff / achievements ---------------------------------------------------
  const staffRaw = isRecord(raw.staff) ? raw.staff : {};
  const staff: SaveStaff = {
    unlockedIds: knownDeduped(staffRaw.unlockedIds, STAFF_IDS),
    claimedSetIds: knownDeduped(staffRaw.claimedSetIds, STAFF_SET_IDS),
  };

  const achievementsRaw = isRecord(raw.achievements) ? raw.achievements : {};
  const achievements: SaveAchievements = {
    claimedIds: knownDeduped(achievementsRaw.claimedIds, ACHIEVEMENT_IDS),
  };

  // Story / season ---------------------------------------------------------
  const storyRaw = isRecord(raw.story) ? raw.story : {};
  const story: SaveStory = {
    readIds: knownDeduped(storyRaw.readIds, STORY_CHAPTER_IDS),
  };

  const currentSeasonIndex = seasonIndexForDay(now);
  const seasonRaw = isRecord(raw.season) ? raw.season : {};
  const seasonCountersRaw: Rec = isRecord(seasonRaw.counters) ? seasonRaw.counters : {};
  const seasonCounters: SeasonCounters = {
    dailyGoals: nonNegInt(seasonCountersRaw.dailyGoals),
    sprintRounds: nonNegInt(seasonCountersRaw.sprintRounds),
    achievements: nonNegInt(seasonCountersRaw.achievements),
    relocations: nonNegInt(seasonCountersRaw.relocations),
  };
  const season: SaveSeason = isRecord(raw.season)
    ? {
        // A stored index higher than the clock's current index is preserved.
        seasonIndex: nonNegInt(seasonRaw.seasonIndex, currentSeasonIndex),
        points: nonNegInt(seasonRaw.points),
        claimedGoalIds: knownDeduped(seasonRaw.claimedGoalIds, SEASON_GOAL_IDS),
        claimedTierIds: knownDeduped(seasonRaw.claimedTierIds, SEASON_TIER_IDS),
        counters: seasonCounters,
        history: seasonHistory(seasonRaw.history),
      }
    : createSeasonState(currentSeasonIndex);

  // Daily goals ------------------------------------------------------------
  const dailyRaw = isRecord(raw.daily) ? raw.daily : {};
  const storedDailyDayKeyValid =
    typeof dailyRaw.dayKey === 'string' && isValidDateKey(dailyRaw.dayKey);
  const dailyDayKey = storedDailyDayKeyValid ? (dailyRaw.dayKey as string) : todayKey;

  const dailyCountersRaw = isRecord(dailyRaw.counters) ? dailyRaw.counters : {};
  const dailyCounters: DailyCounters = {
    taps: nonNegInt(dailyCountersRaw.taps),
    levelsBought: nonNegInt(dailyCountersRaw.levelsBought),
    coinsEarned: nonNegInt(dailyCountersRaw.coinsEarned),
    adsWatched: nonNegInt(dailyCountersRaw.adsWatched),
    offlineHauls: nonNegInt(dailyCountersRaw.offlineHauls),
    boostMs: nonNegInt(dailyCountersRaw.boostMs),
    sprintRounds: nonNegInt(dailyCountersRaw.sprintRounds),
    sprintWins: nonNegInt(dailyCountersRaw.sprintWins),
  };

  const provisional: SaveV1 = {
    version: SAVE_VERSION,
    meta,
    onboarding,
    avatar,
    settings,
    economy,
    boost,
    ads,
    rp,
    daily: {
      dayKey: dailyDayKey,
      bracketAtRoll: 0,
      goals: [],
      counters: dailyCounters,
      claimedTemplateIds: [],
    },
    streak,
    sprint,
    staff,
    achievements,
    story,
    season,
  };

  const storedGoals = validDailyGoals(dailyRaw.goals);
  const storedBracket =
    typeof dailyRaw.bracketAtRoll === 'number' &&
    Number.isInteger(dailyRaw.bracketAtRoll) &&
    dailyRaw.bracketAtRoll >= 0
      ? dailyRaw.bracketAtRoll
      : null;

  let goals: DailyGoal[];
  let bracketAtRoll: number;
  if (storedDailyDayKeyValid && storedGoals !== null && storedBracket !== null) {
    goals = storedGoals;
    bracketAtRoll = storedBracket;
  } else {
    const rolled = rollDailyGoals(provisional, dailyDayKey);
    goals = rolled.goals;
    bracketAtRoll = rolled.bracketAtRoll;
  }

  const daily: SaveDaily = {
    dayKey: dailyDayKey,
    bracketAtRoll,
    goals,
    counters: dailyCounters,
    claimedTemplateIds: knownDeduped(
      dailyRaw.claimedTemplateIds,
      goals.map((goal) => goal.templateId),
    ),
  };

  return {
    version: SAVE_VERSION,
    meta,
    onboarding,
    avatar,
    settings,
    economy,
    boost,
    ads,
    rp,
    daily,
    streak,
    sprint,
    staff,
    achievements,
    story,
    season,
  };
}

// --- Serialization ---------------------------------------------------------

export function serializeSave(save: SaveV1): string {
  return JSON.stringify(save);
}

/**
 * Parse stored JSON into a usable save. `repaired` is true when the stored
 * text was not already the canonical serialization (it had garbage or extra
 * keys) so the caller can save it back.
 */
export function parseSave(raw: string, now: number): ParseSaveResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }

  const save = normalizeSave(parsed, now);
  if (save === null) return { ok: false, reason: 'unsupported-or-unusable' };
  return { ok: true, save, repaired: serializeSave(save) !== raw };
}
