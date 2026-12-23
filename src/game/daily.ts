/**
 * Daily goals, local-calendar rollover and the login streak.
 *
 * Pure rules only: no React, DOM, storage, audio, clock or RNG. Callers pass
 * `now`; all randomness is seeded from the save seed and local date key.
 *
 * Calendar freeze (spec §3.7): when the device date is earlier than
 * `max(daily.dayKey, ads.dayKey)` both slices are frozen. Frozen days roll
 * nothing, emit nothing and never move a stored key backward.
 *
 * Claim precedence:
 * - `claimDailyGoal`: not-found, then frozen, then already-claimed, then
 *   not-complete.
 * - `claimStreak`: already-claimed, then backwards.
 */

import {
  compareDateKeys,
  dayGap,
  localDateKey,
} from './calendar';
import { DAILY_TEMPLATE_DEFS, STREAK_REWARDS } from './config';
import { unboostedIncomePerSec } from './economy';
import { appendRp } from './rp';
import { dailySeed, mulberry32, shuffle } from './rng';
import type {
  DailyCounters,
  DailyGoal,
  DailyTemplateDef,
  DailyTemplateId,
  GameEvent,
  SaveV1,
} from './types';

// --- Result contracts ------------------------------------------------------

export type DailyClaimReason = 'not-found' | 'not-complete' | 'already-claimed' | 'frozen';

export interface RollDailyGoalsResult {
  goals: DailyGoal[];
  bracketAtRoll: number;
}

export interface EnsureCalendarDayResult {
  state: SaveV1;
  rolled: boolean;
  frozen: boolean;
  events: GameEvent[];
}

export interface GoalStatus {
  goal: DailyGoal;
  current: number;
  target: number;
  claimable: boolean;
  claimed: boolean;
}

export interface ClaimDailyGoalResult {
  state: SaveV1;
  ok: boolean;
  reason?: DailyClaimReason;
  events: GameEvent[];
}

export type StreakClaimReason = 'already-claimed' | 'backwards';

export interface StreakStatus {
  cycleDay: number;
  reward: number;
  claimedToday: boolean;
  blockedBackwards: boolean;
}

export interface ClaimStreakResult {
  state: SaveV1;
  ok: boolean;
  reason?: StreakClaimReason;
  reward: number;
  events: GameEvent[];
}

// --- Shared helpers --------------------------------------------------------

/** Two significant digits; 0 stays 0. */
export function niceRound(x: number): number {
  return x === 0 ? 0 : Number(x.toPrecision(2));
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

function templateDef(id: DailyTemplateId): DailyTemplateDef {
  const def = DAILY_TEMPLATE_DEFS.find((candidate) => candidate.id === id);
  if (!def) throw new RangeError(`Unknown daily template: ${id}`);
  return def;
}

// --- Bracket ---------------------------------------------------------------

/** Largest main-game tier ever owned (0 when none). */
export function highestOwnedTierIndex(save: SaveV1): number {
  let highest = 0;
  save.economy.bestLevelByTier.forEach((level, index) => {
    if (level > 0) highest = index;
  });
  return highest;
}

/** Difficulty bracket: relocations plus the highest tier ever owned. */
export function dailyBracket(save: SaveV1): number {
  return save.economy.relocationCount + highestOwnedTierIndex(save);
}

// --- Goal rolling ----------------------------------------------------------

function goalTarget(
  templateId: DailyTemplateId,
  bracket: number,
  baseIncomePerSec: number,
): number {
  switch (templateId) {
    case 'taps':
      return 40 + 10 * Math.min(bracket, 10);
    case 'buy_levels':
      return 15 + 5 * Math.min(bracket, 8);
    case 'watch_ads':
      return 1 + Math.min(2, Math.floor(bracket / 3));
    case 'offline_haul':
      return 1;
    case 'earn_coins':
      return niceRound(Math.max(100, baseIncomePerSec * (120 + 30 * Math.min(bracket, 10))));
    case 'boost_time':
      return (10 + 5 * Math.min(bracket, 4)) * 60_000;
    case 'sprint_rounds':
      return 1 + Math.min(2, Math.floor(bracket / 3));
    case 'sprint_win':
      return 1;
  }
}

/**
 * Deterministic three-goal roll for `dayKey`. Uses the current save state:
 * the bracket and the unboosted income are both read before any reset.
 */
export function rollDailyGoals(save: SaveV1, dayKey: string): RollDailyGoalsResult {
  const bracketAtRoll = dailyBracket(save);
  const baseIncomePerSec = unboostedIncomePerSec(save);
  const rng = mulberry32(dailySeed(save.meta.seed, dayKey));
  const templateIds = DAILY_TEMPLATE_DEFS.map((def) => def.id);
  const chosen = shuffle(templateIds, rng).slice(0, 3);

  const goals: DailyGoal[] = chosen.map((templateId) => {
    const def = templateDef(templateId);
    return {
      templateId,
      target: goalTarget(templateId, bracketAtRoll, baseIncomePerSec),
      difficulty: def.difficulty,
      baseRp: def.baseRp,
      rp: def.baseRp + Math.min(bracketAtRoll, 10),
    };
  });

  return { goals, bracketAtRoll };
}

// --- Calendar rollover -----------------------------------------------------

/** Latest stored day key across the daily and ads slices. */
function latestStoredDayKey(save: SaveV1): string {
  return compareDateKeys(save.daily.dayKey, save.ads.dayKey) >= 0
    ? save.daily.dayKey
    : save.ads.dayKey;
}

/** True when the device date is earlier than a stored day key. */
export function isCalendarFrozen(save: SaveV1, now: number): boolean {
  return compareDateKeys(localDateKey(now), latestStoredDayKey(save)) < 0;
}

/**
 * Advance the calendar to `now`. A strictly later date rolls the daily slice
 * (new goals, zero counters, cleared claims, `dayRolled`) and independently
 * resets the ads count under a new ads key. Equal or frozen days return the
 * input save unchanged.
 */
export function ensureCalendarDay(save: SaveV1, now: number): EnsureCalendarDayResult {
  const todayKey = localDateKey(now);

  if (isCalendarFrozen(save, now)) {
    return { state: save, rolled: false, frozen: true, events: [] };
  }

  const dailyStale = compareDateKeys(todayKey, save.daily.dayKey) > 0;
  const adsStale = compareDateKeys(todayKey, save.ads.dayKey) > 0;
  if (!dailyStale && !adsStale) {
    return { state: save, rolled: false, frozen: false, events: [] };
  }

  const events: GameEvent[] = [];
  let next = save;

  if (dailyStale) {
    const { goals, bracketAtRoll } = rollDailyGoals(save, todayKey);
    next = {
      ...next,
      daily: {
        dayKey: todayKey,
        bracketAtRoll,
        goals,
        counters: zeroDailyCounters(),
        claimedTemplateIds: [],
      },
    };
    events.push({ type: 'dayRolled', dayKey: todayKey });
  }

  if (adsStale) {
    next = { ...next, ads: { dayKey: todayKey, watchedToday: 0 } };
  }

  return { state: next, rolled: dailyStale, frozen: false, events };
}

// --- Goal progress and claims ---------------------------------------------

const PROGRESS_COUNTER: Record<DailyTemplateId, keyof DailyCounters> = {
  taps: 'taps',
  buy_levels: 'levelsBought',
  watch_ads: 'adsWatched',
  offline_haul: 'offlineHauls',
  earn_coins: 'coinsEarned',
  boost_time: 'boostMs',
  sprint_rounds: 'sprintRounds',
  sprint_win: 'sprintWins',
};

/** Today's counter for a goal template (0 for unknown ids). */
export function goalProgress(save: SaveV1, templateId: DailyTemplateId): number {
  const counter = PROGRESS_COUNTER[templateId] as keyof DailyCounters | undefined;
  if (counter === undefined) return 0;
  return save.daily.counters[counter];
}

function findGoal(save: SaveV1, templateId: DailyTemplateId): DailyGoal | undefined {
  return save.daily.goals.find((goal) => goal.templateId === templateId);
}

/** Progress, target and claim flags for one of today's goals. Throws when unknown. */
export function goalStatus(save: SaveV1, templateId: DailyTemplateId): GoalStatus {
  const goal = findGoal(save, templateId);
  if (!goal) throw new RangeError(`Unknown daily goal template: ${templateId}`);

  const current = goalProgress(save, templateId);
  const claimed = save.daily.claimedTemplateIds.includes(templateId);

  return {
    goal,
    current,
    target: goal.target,
    claimable: !claimed && current >= goal.target,
    claimed,
  };
}

/** Claim one completed goal exactly once for its RP reward. */
export function claimDailyGoal(
  save: SaveV1,
  templateId: DailyTemplateId,
  now: number,
): ClaimDailyGoalResult {
  const goal = findGoal(save, templateId);
  if (!goal) return { state: save, ok: false, reason: 'not-found', events: [] };
  if (isCalendarFrozen(save, now)) {
    return { state: save, ok: false, reason: 'frozen', events: [] };
  }
  if (save.daily.claimedTemplateIds.includes(templateId)) {
    return { state: save, ok: false, reason: 'already-claimed', events: [] };
  }
  if (goalProgress(save, templateId) < goal.target) {
    return { state: save, ok: false, reason: 'not-complete', events: [] };
  }

  const source = `daily-goal:${save.daily.dayKey}:${templateId}`;
  const withRp = appendRp(save, { type: 'engagement', amount: goal.rp, source, at: now });

  return {
    state: {
      ...withRp,
      daily: {
        ...withRp.daily,
        claimedTemplateIds: [...withRp.daily.claimedTemplateIds, templateId],
      },
    },
    ok: true,
    events: [{ type: 'rpClaimed', amount: goal.rp, source }],
  };
}

// --- Streak ----------------------------------------------------------------

function clampCycleDay(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(7, Math.max(1, Math.trunc(value)));
}

function streakReward(cycleDay: number): number {
  return STREAK_REWARDS[cycleDay - 1] ?? STREAK_REWARDS[0];
}

/**
 * Cycle day the next claim would use. `cycleDay` in the save is the day just
 * claimed, so a consecutive claim advances it and a gap restarts at day 1.
 */
function nextClaimCycleDay(save: SaveV1, todayKey: string): number {
  const last = save.streak.lastClaimDate;
  const stored = clampCycleDay(save.streak.cycleDay);
  if (last !== null && dayGap(last, todayKey) === 1) return (stored % 7) + 1;
  return 1;
}

/**
 * Streak card state. `cycleDay`/`reward` describe the next claim, or the day
 * just claimed when today is already claimed (or the clock is behind).
 */
export function streakStatus(save: SaveV1, now: number): StreakStatus {
  const todayKey = localDateKey(now);
  const last = save.streak.lastClaimDate;
  const claimedToday = last === todayKey;
  const blockedBackwards = last !== null && compareDateKeys(todayKey, last) < 0;

  const cycleDay =
    claimedToday || blockedBackwards
      ? clampCycleDay(save.streak.cycleDay)
      : nextClaimCycleDay(save, todayKey);

  return { cycleDay, reward: streakReward(cycleDay), claimedToday, blockedBackwards };
}

/** Claim today's streak reward exactly once per local day. */
export function claimStreak(save: SaveV1, now: number): ClaimStreakResult {
  const todayKey = localDateKey(now);
  const last = save.streak.lastClaimDate;

  if (last === todayKey) {
    return { state: save, ok: false, reason: 'already-claimed', reward: 0, events: [] };
  }
  if (last !== null && compareDateKeys(todayKey, last) < 0) {
    return { state: save, ok: false, reason: 'backwards', reward: 0, events: [] };
  }

  const cycleDay = nextClaimCycleDay(save, todayKey);
  const reward = streakReward(cycleDay);
  const source = `streak:${todayKey}`;
  const withRp = appendRp(save, { type: 'engagement', amount: reward, source, at: now });

  return {
    state: {
      ...withRp,
      streak: { lastClaimDate: todayKey, cycleDay },
    },
    ok: true,
    reward,
    events: [{ type: 'rpClaimed', amount: reward, source }],
  };
}
