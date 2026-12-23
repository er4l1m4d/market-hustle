/**
 * Deterministic Hustle Sprint bots used for balance calibration.
 *
 * Pure: no clock, RNG, React, DOM or storage. A bot plays real Sprint rounds
 * through the exported state machine and reports what it earned versus each
 * round's quota, so calibration tests can assert difficulty bands.
 */

import { BUSINESS_BASE_COSTS, BUSINESS_BASE_INCOME, CONSTANTS } from './config';
import { canAfford } from './economy';
import {
  beginSprintRound,
  sprintBuy,
  sprintNextCost,
  sprintTap,
  startNextSprintRound,
  startSprintRun,
  tickSprintTimer,
} from './sprint';
import type { SprintRun } from './types';

// --- Contracts ------------------------------------------------------------

export type SprintBotStrategy = 'competent' | 'naive';

export interface SprintBotOptions {
  tapsPerSecond: 1 | 2;
  strategy: SprintBotStrategy;
  /** Simulation step in ms; defaults to 100. Taps align when this divides the tap interval. */
  tickMs?: number;
  /** Simulated round length in seconds; defaults to the full 60s round. */
  maxSeconds?: number;
}

export interface SprintBotRoundResult {
  earned: number;
  quota: number;
  cleared: boolean;
}

export interface SprintBotRunResult {
  rounds: SprintBotRoundResult[];
  clearedAll: boolean;
  finalScore: number;
}

// --- Constants ------------------------------------------------------------

const TIER_COUNT = BUSINESS_BASE_COSTS.length;
const MILESTONE_STEP = CONSTANTS.MILESTONE_STEP;
const DEFAULT_TICK_MS = 100;
const DEFAULT_MAX_SECONDS = CONSTANTS.SPRINT_ROUND_MS / 1000;
const MAX_PURCHASES_PER_STEP = 200;
const ROUND_COUNT = CONSTANTS.SPRINT_ROUNDS;

// --- Bot decisions --------------------------------------------------------

/** Income/s of one tier at a given level (base x level x milestone doubling). */
function levelIncome(level: number, tier: number): number {
  const base = BUSINESS_BASE_INCOME[tier];
  if (base === undefined || level <= 0) return 0;
  return base * level * 2 ** Math.floor(level / MILESTONE_STEP);
}

/** Extra income/s from one more level of a tier. */
function marginalIncome(run: SprintRun, tier: number): number {
  const level = run.round.levels[tier] ?? 0;
  return levelIncome(level + 1, tier) - levelIncome(level, tier);
}

/**
 * Tier with the best marginal income per coin among affordable tiers, or -1.
 * Ties keep the lowest tier because the comparison is strict.
 */
function bestTier(run: SprintRun): number {
  let best = -1;
  let bestRatio = -1;

  for (let tier = 0; tier < TIER_COUNT; tier += 1) {
    const cost = sprintNextCost(run, tier);
    if (!Number.isFinite(cost) || !canAfford(run.round.coins, cost)) continue;

    const marginal = marginalIncome(run, tier);
    if (marginal <= 0) continue;

    const ratio = marginal / cost;
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = tier;
    }
  }

  return best;
}

/** Buys the best-value tier one level at a time, guarded per buy phase. */
function buyCompetent(run: SprintRun): SprintRun {
  let next = run;

  for (let purchases = 0; purchases < MAX_PURCHASES_PER_STEP; purchases += 1) {
    const tier = bestTier(next);
    if (tier < 0) break;

    const result = sprintBuy(next, tier, 1);
    if (!result.ok) break;
    next = result.run;
  }

  return next;
}

/** Naive bot: one tier-0 level on a tap tick, never bulk. */
function buyNaive(run: SprintRun): SprintRun {
  const result = sprintBuy(run, 0, 1);
  return result.ok ? result.run : run;
}

// --- Simulation -----------------------------------------------------------

interface PlayedRound {
  run: SprintRun;
  cleared: boolean;
}

/** Plays one round in place for the simulated window and reports the outcome. */
function playRound(
  run: SprintRun,
  tapsPerSecond: 1 | 2,
  strategy: SprintBotStrategy,
  tickMs: number,
  maxSeconds: number,
): PlayedRound {
  let state = beginSprintRound(run);
  const tapIntervalMs = 1000 / tapsPerSecond;
  const ticks = Math.max(0, Math.floor((maxSeconds * 1000) / tickMs));

  for (let tick = 1; tick <= ticks; tick += 1) {
    if (state.phase !== 'playing') break;

    state = tickSprintTimer(state, tickMs);

    if (strategy === 'competent') state = buyCompetent(state);

    // Taps land on the real schedule, the first one a full interval in.
    if ((tick * tickMs) % tapIntervalMs === 0) {
      state = sprintTap(state).run;
      if (strategy === 'competent') state = buyCompetent(state);
      // The naive bot shops at most once per second, on a tap tick.
      else if ((tick * tickMs) % 1000 === 0) state = buyNaive(state);
    }
  }

  return { run: state, cleared: state.round.earned >= state.round.quota };
}

/** Chains a cleared round into the next one through the normal Sprint phases. */
function advanceRound(run: SprintRun): SprintRun {
  const cleared: SprintRun = {
    ...run,
    completedScore: run.completedScore + run.round.earned,
    phase: 'round_clear',
  };
  return startNextSprintRound(cleared);
}

/**
 * Simulates a whole Sprint at `stage` with one bot. Later rounds are skipped
 * once a round misses its quota. `finalScore` is production only, never the
 * starting bankroll.
 */
export function simulateSprintRun(
  stage: number,
  opts: SprintBotOptions,
): SprintBotRunResult {
  const tickMs = Math.max(1, Math.floor(opts.tickMs ?? DEFAULT_TICK_MS));
  const maxSeconds = Math.min(opts.maxSeconds ?? DEFAULT_MAX_SECONDS, DEFAULT_MAX_SECONDS);
  const rounds: SprintBotRoundResult[] = [];
  let run = startSprintRun(stage);

  for (let index = 0; index < ROUND_COUNT; index += 1) {
    const played = playRound(run, opts.tapsPerSecond, opts.strategy, tickMs, maxSeconds);
    rounds.push({
      earned: played.run.round.earned,
      quota: played.run.round.quota,
      cleared: played.cleared,
    });

    if (!played.cleared) break;
    if (index < ROUND_COUNT - 1) run = advanceRound(played.run);
  }

  return {
    rounds,
    clearedAll: rounds.length === ROUND_COUNT && rounds.every((round) => round.cleared),
    finalScore: rounds.reduce((sum, round) => sum + round.earned, 0),
  };
}
