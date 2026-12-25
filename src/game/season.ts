/**
 * Season math: fixed-length seasons, rotating goal sets and reward tiers.
 *
 * Pure module: no React, DOM, storage, audio, clock or RNG. Callers pass
 * `nowMs`; every boundary is computed from the raw UTC epoch milliseconds.
 */

import type { SaveSeason, SeasonGoalDef, SeasonGoalId, SeasonTierDef, SeasonTierId } from './types';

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
