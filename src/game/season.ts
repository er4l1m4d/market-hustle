/**
 * Season math: fixed-length seasons, rotating goal sets and reward tiers.
 *
 * Pure module: no React, DOM, storage, audio, clock or RNG. Callers pass
 * `nowMs`; every boundary is computed from the raw UTC epoch milliseconds.
 */

import { rankForSeason, rankRewardRp } from './ranking';
import { appendRp } from './rp';
import type {
  GameEvent,
  SaveSeason,
  SaveV1,
  SeasonAction,
  SeasonCounters,
  SeasonGoalDef,
  SeasonGoalId,
  SeasonHistoryEntry,
  SeasonTierDef,
  SeasonTierId,
} from './types';

export type { SeasonGoalDef, SeasonTierDef } from './types';

/** One season lasts four calendar weeks. */
export const SEASON_LENGTH_DAYS = 28;
export const SEASON_DURATION_MS = SEASON_LENGTH_DAYS * 24 * 60 * 60 * 1000;
/** Season 0 starts at this UTC instant (2026-01-01T00:00:00Z). */
export const SEASON_EPOCH_UTC_MS = Date.UTC(2026, 0, 1);
/** Finished seasons kept in the save slice, most recent last. */
export const SEASON_HISTORY_LIMIT = 12;

export const SEASON_GOAL_IDS: readonly SeasonGoalId[] = [
  'daily_goals',
  'sprint_rounds',
  'achievements',
  'relocations',
];

export const SEASON_TIER_IDS: readonly SeasonTierId[] = [
  'tier_20',
  'tier_50',
  'tier_100',
  'tier_175',
  'tier_275',
  'tier_400',
];

export const SEASON_GOAL_DEFS: Record<SeasonGoalId, SeasonGoalDef> = {
  daily_goals: { id: 'daily_goals', title: 'Claim daily goals', target: 5, rp: 10, bonusPoints: 25 },
  sprint_rounds: {
    id: 'sprint_rounds',
    title: 'Clear Sprint rounds',
    target: 6,
    rp: 15,
    bonusPoints: 35,
  },
  achievements: {
    id: 'achievements',
    title: 'Claim achievements',
    target: 2,
    rp: 15,
    bonusPoints: 35,
  },
  relocations: {
    id: 'relocations',
    title: 'Relocate to a new city',
    target: 1,
    rp: 20,
    bonusPoints: 50,
  },
};

export const SEASON_TIER_DEFS: readonly SeasonTierDef[] = [
  { id: 'tier_20', threshold: 20, rp: 5 },
  { id: 'tier_50', threshold: 50, rp: 10 },
  { id: 'tier_100', threshold: 100, rp: 15 },
  { id: 'tier_175', threshold: 175, rp: 20 },
  { id: 'tier_275', threshold: 275, rp: 25 },
  { id: 'tier_400', threshold: 400, rp: 35 },
];

/** Season index containing `nowMs`; time before the epoch is season 0. */
export function seasonIndexForDay(nowMs: number): number {
  if (!Number.isFinite(nowMs)) return 0;
  return Math.max(0, Math.floor((nowMs - SEASON_EPOCH_UTC_MS) / SEASON_DURATION_MS));
}

/** UTC instant at which the given season starts. */
export function seasonStartMs(seasonIndex: number): number {
  return SEASON_EPOCH_UTC_MS + Math.max(0, Math.floor(seasonIndex)) * SEASON_DURATION_MS;
}

/** UTC instant at which the given season ends (the next season's start). */
export function seasonEndMs(seasonIndex: number): number {
  return seasonStartMs(seasonIndex) + SEASON_DURATION_MS;
}

/** Time left in the season, capped to the duration and never negative. */
export function seasonCountdownMs(seasonIndex: number, nowMs: number): number {
  return Math.min(SEASON_DURATION_MS, Math.max(0, seasonEndMs(seasonIndex) - nowMs));
}

/** Fraction of the season already elapsed, clamped to 0..1 (non-finite -> 0). */
export function elapsedSeasonFraction(nowMs: number, seasonIndex: number): number {
  const fraction = (nowMs - seasonStartMs(seasonIndex)) / SEASON_DURATION_MS;
  if (!Number.isFinite(fraction)) return 0;
  return Math.min(1, Math.max(0, fraction));
}

/**
 * The season's three active goals: the four-goal set rotates by one each
 * season, so every goal is active in three of any four consecutive seasons.
 */
export function activeSeasonGoals(seasonIndex: number): SeasonGoalDef[] {
  const start = ((Math.max(0, Math.floor(seasonIndex)) % 4) + 4) % 4;
  return [0, 1, 2].map(
    (offset) => SEASON_GOAL_DEFS[SEASON_GOAL_IDS[(start + offset) % 4] as SeasonGoalId],
  );
}

/** A brand new season slice at `seasonIndex` with nothing claimed yet. */
export function createSeasonState(seasonIndex: number): SaveSeason {
  return {
    seasonIndex: Math.max(0, Math.floor(seasonIndex)),
    points: 0,
    claimedGoalIds: [],
    claimedTierIds: [],
    counters: { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 },
    history: [],
  };
}

// --- Season transitions ---------------------------------------------------

export const SEASON_ACTION_POINTS: Record<SeasonAction, number> = {
  daily_goal: 5,
  daily_streak: 10,
  sprint_round_clear: 10,
  sprint_win: 30,
  achievement_claim: 15,
  relocation: 25,
};

const ACTION_COUNTER_KEYS: Partial<Record<SeasonAction, keyof SeasonCounters>> = {
  daily_goal: 'dailyGoals',
  sprint_round_clear: 'sprintRounds',
  achievement_claim: 'achievements',
  relocation: 'relocations',
};

const GOAL_COUNTER_KEYS: Record<SeasonGoalId, keyof SeasonCounters> = {
  daily_goals: 'dailyGoals',
  sprint_rounds: 'sprintRounds',
  achievements: 'achievements',
  relocations: 'relocations',
};

/** 1-based season number shown to players. */
export function seasonNumber(seasonIndex: number): number {
  return Math.max(0, Math.floor(seasonIndex)) + 1;
}

export interface SeasonGoalProgress {
  def: SeasonGoalDef;
  progress: number;
  claimed: boolean;
  claimable: boolean;
}

export interface SeasonTierProgress {
  def: SeasonTierDef;
  claimed: boolean;
  reached: boolean;
  claimable: boolean;
}

/** Progress for the season's active goals, in rotation order. */
export function seasonGoalProgress(save: SaveV1): SeasonGoalProgress[] {
  const season = save.season;
  return activeSeasonGoals(season.seasonIndex).map((def) => {
    const progress = season.counters[GOAL_COUNTER_KEYS[def.id]];
    const claimed = season.claimedGoalIds.includes(def.id);
    return { def, progress, claimed, claimable: !claimed && progress >= def.target };
  });
}

/** Progress for every reward tier, in SEASON_TIER_DEFS order. */
export function seasonTierProgress(save: SaveV1): SeasonTierProgress[] {
  const season = save.season;
  let earlierClaimed = true;
  return SEASON_TIER_DEFS.map((def) => {
    const claimed = season.claimedTierIds.includes(def.id);
    const reached = season.points >= def.threshold;
    const claimable = reached && !claimed && earlierClaimed;
    earlierClaimed = earlierClaimed && claimed;
    return { def, claimed, reached, claimable };
  });
}

export interface SeasonTransitionResult {
  state: SaveV1;
  ok: boolean;
  reason?: 'not-active' | 'not-reached' | 'already-claimed' | 'out-of-order';
  events: GameEvent[];
}

function failSeasonTransition(
  save: SaveV1,
  reason: 'not-active' | 'not-reached' | 'already-claimed' | 'out-of-order',
): SeasonTransitionResult {
  return { state: save, ok: false, reason, events: [] };
}

/**
 * Record one player action against the current season. Pure and always
 * succeeds; never mutates `save`.
 */
export function recordSeasonAction(save: SaveV1, action: SeasonAction): SaveV1 {
  const season = save.season;
  const counters: SeasonCounters = { ...season.counters };
  const counterKey = ACTION_COUNTER_KEYS[action];
  if (counterKey !== undefined) counters[counterKey] += 1;
  return {
    ...save,
    season: {
      ...season,
      points: season.points + SEASON_ACTION_POINTS[action],
      counters,
    },
  };
}

/** Claim one active goal for RP and bonus season points. */
export function claimSeasonGoal(
  save: SaveV1,
  goalId: SeasonGoalId,
  nowMs: number,
): SeasonTransitionResult {
  const season = save.season;
  if (!activeSeasonGoals(season.seasonIndex).some((goal) => goal.id === goalId)) {
    return failSeasonTransition(save, 'not-active');
  }
  if (season.claimedGoalIds.includes(goalId)) {
    return failSeasonTransition(save, 'already-claimed');
  }
  const def = SEASON_GOAL_DEFS[goalId];
  const progress = season.counters[GOAL_COUNTER_KEYS[goalId]];
  if (progress < def.target) {
    return failSeasonTransition(save, 'not-reached');
  }
  const withRp = appendRp(save, {
    type: 'engagement',
    amount: def.rp,
    source: `Season ${String(seasonNumber(season.seasonIndex))} goal ${goalId}`,
    at: nowMs,
  });
  const state: SaveV1 = {
    ...withRp,
    season: {
      ...season,
      points: season.points + def.bonusPoints,
      claimedGoalIds: [...season.claimedGoalIds, goalId],
    },
  };
  return {
    state,
    ok: true,
    events: [
      { type: 'seasonGoalClaimed', goalId, rp: def.rp, bonusPoints: def.bonusPoints },
    ],
  };
}

/** Claim one reached tier for RP, in table order. */
export function claimSeasonTier(
  save: SaveV1,
  tierId: SeasonTierId,
  nowMs: number,
): SeasonTransitionResult {
  const season = save.season;
  if (season.claimedTierIds.includes(tierId)) {
    return failSeasonTransition(save, 'already-claimed');
  }
  const tierIndex = SEASON_TIER_DEFS.findIndex((tier) => tier.id === tierId);
  const def = SEASON_TIER_DEFS[tierIndex];
  if (tierIndex < 0 || def === undefined) {
    // Unreachable for a valid SeasonTierId; keeps the indexed lookup total.
    return failSeasonTransition(save, 'not-active');
  }
  if (season.points < def.threshold) {
    return failSeasonTransition(save, 'not-reached');
  }
  const earlierUnclaimed = SEASON_TIER_DEFS.slice(0, tierIndex).some(
    (tier) => !season.claimedTierIds.includes(tier.id),
  );
  if (earlierUnclaimed) {
    return failSeasonTransition(save, 'out-of-order');
  }
  const withRp = appendRp(save, {
    type: 'engagement',
    amount: def.rp,
    source: `Season ${String(seasonNumber(season.seasonIndex))} tier ${tierId}`,
    at: nowMs,
  });
  const state: SaveV1 = {
    ...withRp,
    season: {
      ...season,
      claimedTierIds: [...season.claimedTierIds, tierId],
    },
  };
  return {
    state,
    ok: true,
    events: [{ type: 'seasonTierClaimed', tierId, rp: def.rp }],
  };
}

export interface SeasonRolloverResult {
  state: SaveV1;
  rolled: boolean;
  archived: SeasonHistoryEntry | null;
  events: GameEvent[];
}

/**
 * Roll the stored season into history and reset to the season containing
 * `nowMs`. No-op (same `save` reference) when the clock has not passed the
 * stored season, including a stored season that is ahead of the clock.
 */
export function rolloverSeason(save: SaveV1, nowMs: number): SeasonRolloverResult {
  const stored = save.season;
  const storedIndex = stored.seasonIndex;
  const target = seasonIndexForDay(nowMs);
  if (target <= storedIndex) {
    return { state: save, rolled: false, archived: null, events: [] };
  }
  const rank = rankForSeason(stored.points, storedIndex, 1);
  const rewardRp = rankRewardRp(rank);
  const archived: SeasonHistoryEntry = {
    seasonIndex: storedIndex,
    points: stored.points,
    rank,
    rewardRp,
  };
  const history = [...stored.history, archived].slice(-SEASON_HISTORY_LIMIT);
  const nextSeason: SaveSeason = { ...createSeasonState(target), history };
  const rolledSave: SaveV1 = { ...save, season: nextSeason };
  const state =
    rewardRp > 0
      ? appendRp(rolledSave, {
          type: 'engagement',
          amount: rewardRp,
          source: `Season ${String(seasonNumber(storedIndex))} rank #${String(rank)}`,
          at: nowMs,
        })
      : rolledSave;
  return {
    state,
    rolled: true,
    archived,
    events: [{ type: 'seasonRolled', seasonIndex: target, previous: archived }],
  };
}
