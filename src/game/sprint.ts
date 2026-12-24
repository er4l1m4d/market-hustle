/**
 * Hustle Sprint: a self-contained temporary economy and round state machine.
 *
 * Pure functions only: no React, DOM, storage, audio, clock or RNG. The run
 * carries its own wallet and business levels, so nothing here reads or writes
 * the main-game save economy. Quotas scale with the round ramp and the
 * persistent Sprint stage; `expireSprintRound` is the only function that
 * touches the save, and it reports every change as a `GameEvent`.
 */

import { localDateKey } from './calendar';
import {
  BUSINESS_BASE_COSTS,
  BUSINESS_BASE_INCOME,
  CONSTANTS,
  SPRINT_BASE_QUOTAS,
  SPRINT_ROUND_RAMP,
  SPRINT_STAGE_STEP,
  SPRINT_START_BANKROLLS,
} from './config';
import { isCalendarFrozen } from './daily';
import { buyCost, canAfford } from './economy';
import { withProgress } from './progress';
import type {
  BuyMode,
  DailyCounters,
  GameEvent,
  SaveSprint,
  SaveV1,
  SprintRound,
  SprintRun,
} from './types';

// --- Constants ------------------------------------------------------------

const COST_GROWTH = 1.15;
const TIER_COUNT = BUSINESS_BASE_COSTS.length;
const MILESTONE_STEP = CONSTANTS.MILESTONE_STEP;
const MAX_BUY_LEVELS = CONSTANTS.MAX_BUY_LEVELS;
/** Relative tolerance when comparing earned coins against the quota. */
const QUOTA_TOLERANCE = 1e-6;
/** Runtime validation list; typed wide so an invalid mode is still checked. */
const VALID_BUY_MODES: readonly unknown[] = [1, 10, 100, 'max'];

// --- Result contracts -----------------------------------------------------

export interface SprintTapResult {
  run: SprintRun;
  gain: number;
}

export type SprintBuyReason = 'phase' | 'tier' | 'mode' | 'unaffordable';

export interface SprintBuyResult {
  run: SprintRun;
  ok: boolean;
  reason?: SprintBuyReason;
  cost: number;
  levelsBought: number;
}

export interface ExpireSprintRoundResult {
  state: SaveV1;
  run: SprintRun;
  ok: boolean;
  events: GameEvent[];
}

// --- Run setup ------------------------------------------------------------

/** Round quota: base x round ramp x additive stage multiplier, rounded up. */
export function sprintQuota(roundIndex: 0 | 1 | 2, stage: number): number {
  return Math.ceil(
    SPRINT_BASE_QUOTAS[roundIndex] *
      SPRINT_ROUND_RAMP[roundIndex] *
      (1 + SPRINT_STAGE_STEP * (stage - 1)),
  );
}

/** A fresh round with its bankroll, empty shop and quota. */
export function createSprintRound(roundIndex: 0 | 1 | 2, stage: number): SprintRound {
  const bankroll = SPRINT_START_BANKROLLS[roundIndex];
  return {
    roundIndex,
    bankroll,
    coins: bankroll,
    earned: 0,
    quota: sprintQuota(roundIndex, stage),
    levels: Array.from({ length: TIER_COUNT }, () => 0),
  };
}

/** A run waiting on the round intro, starting from round 0. */
export function startSprintRun(stage: number): SprintRun {
  return {
    stage,
    roundIndex: 0,
    round: createSprintRound(0, stage),
    completedScore: 0,
    timeRemainingMs: CONSTANTS.SPRINT_ROUND_MS,
    phase: 'round_intro',
  };
}

/** Leaves the round intro: `round_intro` -> `playing`, otherwise unchanged. */
export function beginSprintRound(run: SprintRun): SprintRun {
  if (run.phase !== 'round_intro') return run;
  return { ...run, phase: 'playing' };
}

/**
 * Moves from a cleared round to the next one: only from `round_clear`,
 * preserving the banked score and resetting the timer.
 */
export function startNextSprintRound(run: SprintRun): SprintRun {
  if (run.phase !== 'round_clear') return run;
  const nextIndex = run.roundIndex + 1;
  if (nextIndex > 2) return run;
  const roundIndex = nextIndex as 0 | 1 | 2;
  return {
    ...run,
    roundIndex,
    round: createSprintRound(roundIndex, run.stage),
    timeRemainingMs: CONSTANTS.SPRINT_ROUND_MS,
    phase: 'playing',
  };
}

// --- Temporary economy ----------------------------------------------------

function levelOf(run: SprintRun, tier: number): number {
  return run.round.levels[tier] ?? 0;
}

function isValidTier(tier: number): boolean {
  return Number.isInteger(tier) && tier >= 0 && tier < TIER_COUNT;
}

/** Temporary income/s for one tier: base x level x milestone doubling, no main-game multipliers. */
export function sprintIncomePerTier(run: SprintRun, tier: number): number {
  const base = BUSINESS_BASE_INCOME[tier];
  const level = levelOf(run, tier);
  if (base === undefined || level <= 0) return 0;
  return base * level * 2 ** Math.floor(level / MILESTONE_STEP);
}

/** Temporary income/s: base x level x milestone doubling, with no main-game multipliers. */
export function sprintIncomePerSec(run: SprintRun): number {
  let total = 0;
  run.round.levels.forEach((_level, tier) => {
    total += sprintIncomePerTier(run, tier);
  });
  return total;
}

/** Cost of the next level for a tier: base cost x 1.15^level. */
export function sprintNextCost(run: SprintRun, tier: number): number {
  const base = BUSINESS_BASE_COSTS[tier];
  if (base === undefined) return Number.POSITIVE_INFINITY;
  return base * COST_GROWTH ** levelOf(run, tier);
}

/** Geometric-series cost of the next `k` levels for a tier. */
export function sprintBulkCost(run: SprintRun, tier: number, k: number): number {
  return buyCost(sprintNextCost(run, tier), k);
}

/**
 * Levels the wallet affords right now, clamped to the per-press cap. The log
 * estimate is corrected against the exact bulk cost so boundary values stay
 * consistent with `canAfford`.
 */
export function sprintMaxAffordableLevels(run: SprintRun, tier: number): number {
  if (!isValidTier(tier)) return 0;

  const firstCost = sprintNextCost(run, tier);
  if (!Number.isFinite(firstCost) || firstCost <= 0) return 0;

  const coins = run.round.coins;
  if (Number.isNaN(coins) || coins <= 0) return 0;

  const estimate =
    Math.log(1 + (coins * (COST_GROWTH - 1)) / firstCost) / Math.log(COST_GROWTH);
  let levels = Math.min(MAX_BUY_LEVELS, Math.max(0, Math.floor(estimate)));

  while (levels > 0 && !canAfford(coins, buyCost(firstCost, levels))) {
    levels -= 1;
  }
  while (levels < MAX_BUY_LEVELS && canAfford(coins, buyCost(firstCost, levels + 1))) {
    levels += 1;
  }
  return levels;
}

/** One tap while playing: `1 + 5% income`, credited to wallet and earned. */
export function sprintTap(run: SprintRun): SprintTapResult {
  if (run.phase !== 'playing') return { run, gain: 0 };

  const gain = 1 + 0.05 * sprintIncomePerSec(run);
  return {
    run: {
      ...run,
      round: {
        ...run.round,
        coins: run.round.coins + gain,
        earned: run.round.earned + gain,
      },
    },
    gain,
  };
}

/**
 * Buy `mode` levels of one tier with the temporary wallet. Rejections return
 * the input run unchanged; a purchase never touches `earned` or the quota.
 */
export function sprintBuy(run: SprintRun, tier: number, mode: BuyMode): SprintBuyResult {
  const reject = (reason: SprintBuyReason): SprintBuyResult => ({
    run,
    ok: false,
    reason,
    cost: 0,
    levelsBought: 0,
  });

  if (run.phase !== 'playing') return reject('phase');
  if (!isValidTier(tier)) return reject('tier');
  if (!VALID_BUY_MODES.includes(mode)) return reject('mode');

  const levels = mode === 'max' ? sprintMaxAffordableLevels(run, tier) : mode;
  if (levels < 1) return reject('unaffordable');

  const cost = sprintBulkCost(run, tier, levels);
  if (!canAfford(run.round.coins, cost)) return reject('unaffordable');

  return {
    run: {
      ...run,
      round: {
        ...run.round,
        coins: Math.max(0, run.round.coins - cost),
        levels: run.round.levels.map((value, index) =>
          index === tier ? value + levels : value,
        ),
      },
    },
    ok: true,
    cost,
    levelsBought: levels,
  };
}

// --- Timer and phases -----------------------------------------------------

/** Counts the timer down while playing; ignores negative/non-finite deltas and floors at 0. */
export function tickSprintTimer(run: SprintRun, realDeltaMs: number): SprintRun {
  if (run.phase !== 'playing') return run;

  const delta = Number.isFinite(realDeltaMs) ? Math.max(0, realDeltaMs) : 0;
  if (delta === 0) return run;

  return { ...run, timeRemainingMs: Math.max(0, run.timeRemainingMs - delta) };
}

/** `playing` -> `paused`, otherwise unchanged. */
export function pauseSprintRun(run: SprintRun): SprintRun {
  if (run.phase !== 'playing') return run;
  return { ...run, phase: 'paused' };
}

/** `paused` -> `playing`, otherwise unchanged. */
export function resumeSprintRun(run: SprintRun): SprintRun {
  if (run.phase !== 'paused') return run;
  return { ...run, phase: 'playing' };
}

// --- Score ----------------------------------------------------------------

/**
 * Live score: the banked completed score plus the current round's earned coins
 * unless that round is already banked (`round_clear`, `won`).
 */
export function runScore(run: SprintRun): number {
  if (run.phase === 'round_clear' || run.phase === 'won') return run.completedScore;
  return run.completedScore + run.round.earned;
}

// --- Round expiry ---------------------------------------------------------

/**
 * Settles a finished round. Acts only when playing with no time left:
 * - below quota: the run is lost (best score kept, current round retained);
 * - rounds 0/1: the round is cleared and its score banked;
 * - round 2: the Sprint is won, advancing the persistent stage.
 *
 * Every settlement counts a played round and, unless the calendar is frozen,
 * a daily Sprint round (and a daily win on a win). The result runs through
 * `withProgress` so Mechanic unlocks and achievement announcements are emitted.
 */
export function expireSprintRound(
  save: SaveV1,
  run: SprintRun,
  now: number,
): ExpireSprintRoundResult {
  if (run.phase !== 'playing' || run.timeRemainingMs > 0) {
    return { state: save, run, ok: false, events: [] };
  }

  const finalScore = run.completedScore + run.round.earned;
  const cleared = run.round.earned + QUOTA_TOLERANCE >= run.round.quota;
  const frozen = isCalendarFrozen(save, now);

  let sprint: SaveSprint = {
    ...save.sprint,
    roundsPlayed: save.sprint.roundsPlayed + 1,
  };
  let counters: DailyCounters = frozen
    ? save.daily.counters
    : { ...save.daily.counters, sprintRounds: save.daily.counters.sprintRounds + 1 };
  const events: GameEvent[] = [];
  let nextRun: SprintRun;

  if (!cleared) {
    sprint = { ...sprint, bestScore: Math.max(save.sprint.bestScore, finalScore) };
    events.push({
      type: 'sprintLose',
      failedRound: run.roundIndex + 1,
      score: finalScore,
      bestScore: sprint.bestScore,
    });
    nextRun = { ...run, phase: 'lost' };
  } else if (run.roundIndex < 2) {
    events.push({ type: 'sprintRoundClear', round: run.roundIndex + 1, score: finalScore });
    nextRun = { ...run, completedScore: finalScore, phase: 'round_clear' };
  } else {
    const stage = save.sprint.stage + 1;
    const newBest = finalScore > save.sprint.bestScore;
    sprint = {
      ...sprint,
      stage,
      wins: save.sprint.wins + 1,
      bestScore: Math.max(save.sprint.bestScore, finalScore),
      winningDays: [...new Set([...save.sprint.winningDays, localDateKey(now)])].sort(),
    };
    if (!frozen) {
      counters = { ...counters, sprintWins: counters.sprintWins + 1 };
    }
    events.push({ type: 'sprintWin', score: finalScore, stage, newBest });
    nextRun = { ...run, completedScore: finalScore, phase: 'won' };
  }

  const next: SaveV1 = {
    ...save,
    sprint,
    daily: { ...save.daily, counters },
  };

  const progressed = withProgress(save, next, events, now);
  return { state: progressed.state, run: nextRun, ok: true, events: progressed.events };
}
