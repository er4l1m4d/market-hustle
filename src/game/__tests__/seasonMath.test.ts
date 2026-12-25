import { describe, expect, it } from 'vitest';
import {
  SEASON_DURATION_MS,
  SEASON_EPOCH_UTC_MS,
  SEASON_GOAL_DEFS,
  SEASON_LENGTH_DAYS,
  SEASON_TIER_DEFS,
  activeSeasonGoals,
  createSeasonState,
  elapsedSeasonFraction,
  seasonCountdownMs,
  seasonEndMs,
  seasonIndexForDay,
  seasonStartMs,
} from '../season';

describe('season constants', () => {
  it('derives the duration and epoch from the spec', () => {
    expect(SEASON_LENGTH_DAYS).toBe(28);
    expect(SEASON_DURATION_MS).toBe(28 * 24 * 60 * 60 * 1000);
    expect(SEASON_EPOCH_UTC_MS).toBe(Date.UTC(2026, 0, 1));
  });
});

describe('seasonIndexForDay', () => {
  it('is 0 at the epoch and through the last millisecond of season 0', () => {
    expect(seasonIndexForDay(Date.UTC(2026, 0, 1))).toBe(0);
    expect(seasonIndexForDay(Date.UTC(2026, 0, 28) - 1)).toBe(0);
  });

  it('steps up exactly at each 28-day boundary', () => {
    expect(seasonIndexForDay(Date.UTC(2026, 0, 29) - 1)).toBe(0);
    expect(seasonIndexForDay(Date.UTC(2026, 0, 29))).toBe(1);
    expect(seasonIndexForDay(Date.UTC(2026, 1, 26))).toBe(2);
  });

  it('is 0 before the epoch and for non-finite instants', () => {
    expect(seasonIndexForDay(Date.UTC(2025, 11, 31))).toBe(0);
    expect(seasonIndexForDay(-1)).toBe(0);
    expect(seasonIndexForDay(Number.NaN)).toBe(0);
    expect(seasonIndexForDay(Number.POSITIVE_INFINITY)).toBe(0);
  });
});

describe('season boundaries', () => {
  it('starts at the epoch and spans exactly one duration per season', () => {
    expect(seasonStartMs(0)).toBe(SEASON_EPOCH_UTC_MS);
    expect(seasonStartMs(2)).toBe(SEASON_EPOCH_UTC_MS + 2 * SEASON_DURATION_MS);
    expect(seasonEndMs(3) - seasonStartMs(3)).toBe(SEASON_DURATION_MS);
  });

  it('floors fractional indexes and clamps negatives to season 0', () => {
    expect(seasonStartMs(3.9)).toBe(seasonStartMs(3));
    expect(seasonStartMs(-4)).toBe(SEASON_EPOCH_UTC_MS);
  });
});

describe('seasonCountdownMs', () => {
  it('equals the duration at the season start and never exceeds it', () => {
    expect(seasonCountdownMs(0, seasonStartMs(0))).toBe(SEASON_DURATION_MS);
    expect(seasonCountdownMs(0, seasonStartMs(0) - 123)).toBe(SEASON_DURATION_MS);
  });

  it('counts the remaining time mid-season and reaches 0 at the end', () => {
    const mid = seasonStartMs(2) + SEASON_DURATION_MS / 2;
    expect(seasonCountdownMs(2, mid)).toBe(SEASON_DURATION_MS / 2);
    expect(seasonCountdownMs(2, seasonEndMs(2))).toBe(0);
    expect(seasonCountdownMs(2, seasonEndMs(2) + 86_400_000)).toBe(0);
  });
});

describe('elapsedSeasonFraction', () => {
  it('is 0 at the start, 0.5 mid-season and clamped to 1 after the end', () => {
    expect(elapsedSeasonFraction(seasonStartMs(3), 3)).toBe(0);
    expect(elapsedSeasonFraction(seasonStartMs(3) - 1, 3)).toBe(0);
    expect(elapsedSeasonFraction(seasonStartMs(3) + SEASON_DURATION_MS / 2, 3)).toBe(0.5);
    expect(elapsedSeasonFraction(seasonEndMs(3) + 1234, 3)).toBe(1);
    expect(elapsedSeasonFraction(Number.NaN, 3)).toBe(0);
  });
});

describe('activeSeasonGoals', () => {
  it('rotates three of the four goals with the season index', () => {
    expect(activeSeasonGoals(0).map((goal) => goal.id)).toEqual([
      'daily_goals',
      'sprint_rounds',
      'achievements',
    ]);
    expect(activeSeasonGoals(1).map((goal) => goal.id)).toEqual([
      'sprint_rounds',
      'achievements',
      'relocations',
    ]);
    expect(activeSeasonGoals(4)).toEqual(activeSeasonGoals(0));
  });

  it('matches the goal table (id, title, target, rp and bonus points)', () => {
    expect(activeSeasonGoals(0)).toEqual([
      { id: 'daily_goals', title: 'Claim daily goals', target: 5, rp: 10, bonusPoints: 25 },
      { id: 'sprint_rounds', title: 'Clear Sprint rounds', target: 6, rp: 15, bonusPoints: 35 },
      { id: 'achievements', title: 'Claim achievements', target: 2, rp: 15, bonusPoints: 35 },
    ]);
    expect(SEASON_GOAL_DEFS.relocations).toEqual({
      id: 'relocations',
      title: 'Relocate to a new city',
      target: 1,
      rp: 20,
      bonusPoints: 50,
    });
  });
});

describe('SEASON_TIER_DEFS', () => {
  it('matches the tier table (threshold and rp)', () => {
    expect(SEASON_TIER_DEFS).toEqual([
      { id: 'tier_20', threshold: 20, rp: 5 },
      { id: 'tier_50', threshold: 50, rp: 10 },
      { id: 'tier_100', threshold: 100, rp: 15 },
      { id: 'tier_175', threshold: 175, rp: 20 },
      { id: 'tier_275', threshold: 275, rp: 25 },
      { id: 'tier_400', threshold: 400, rp: 35 },
    ]);
  });
});

describe('createSeasonState', () => {
  it('builds a fresh season slice for the given index', () => {
    expect(createSeasonState(5)).toEqual({
      seasonIndex: 5,
      points: 0,
      claimedGoalIds: [],
      claimedTierIds: [],
      counters: { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 },
      history: [],
    });
  });

  it('floors fractional indexes and clamps negatives to season 0', () => {
    expect(createSeasonState(2.9).seasonIndex).toBe(2);
    expect(createSeasonState(-4).seasonIndex).toBe(0);
  });
});
