import { describe, expect, it } from 'vitest';
import { makeSave } from '../../test/fixtures';
import {
  SEASON_ACTION_POINTS,
  SEASON_GOAL_DEFS,
  SEASON_HISTORY_LIMIT,
  SEASON_TIER_DEFS,
  SEASON_TIER_IDS,
  claimSeasonGoal,
  claimSeasonTier,
  createSeasonState,
  recordSeasonAction,
  rolloverSeason,
  seasonEndMs,
  seasonGoalProgress,
  seasonNumber,
  seasonStartMs,
  seasonTierProgress,
} from '../season';
import type {
  RpEntry,
  SaveSeason,
  SaveV1,
  SeasonCounters,
  SeasonHistoryEntry,
} from '../types';

const NOW = new Date(2027, 0, 5, 12, 0, 0).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

const base = makeSave(NOW);

const inSeason = (idx: number, patch: Partial<SaveSeason> = {}): SaveV1 =>
  makeSave(NOW, { season: { ...createSeasonState(idx), ...patch } });

const counters = (patch: Partial<SeasonCounters> = {}): SeasonCounters => ({
  dailyGoals: 0,
  sprintRounds: 0,
  achievements: 0,
  relocations: 0,
  ...patch,
});

const rpEntries = (save: SaveV1): RpEntry[] => save.rp.entries;

describe('seasonNumber', () => {
  it('is the 1-based display number of a season index', () => {
    expect(seasonNumber(0)).toBe(1);
    expect(seasonNumber(4)).toBe(5);
    expect(seasonNumber(2.9)).toBe(3);
    expect(seasonNumber(-3)).toBe(1);
  });
});

describe('SEASON_ACTION_POINTS and recordSeasonAction', () => {
  it('matches the action point table', () => {
    expect(SEASON_ACTION_POINTS).toEqual({
      daily_goal: 5,
      daily_streak: 10,
      sprint_round_clear: 10,
      sprint_win: 30,
      achievement_claim: 15,
      relocation: 25,
    });
  });

  it.each([
    ['daily_goal', 5, { dailyGoals: 1, sprintRounds: 0, achievements: 0, relocations: 0 }],
    ['daily_streak', 10, { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 }],
    ['sprint_round_clear', 10, { dailyGoals: 0, sprintRounds: 1, achievements: 0, relocations: 0 }],
    ['sprint_win', 30, { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 }],
    ['achievement_claim', 15, { dailyGoals: 0, sprintRounds: 0, achievements: 1, relocations: 0 }],
    ['relocation', 25, { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 1 }],
  ] as const)(
    'records %s for %i points and increments only its counter',
    (action, points, expectedCounters) => {
      const input = inSeason(2);
      const before = structuredClone(input);
      const next = recordSeasonAction(input, action);

      expect(SEASON_ACTION_POINTS[action]).toBe(points);
      expect(next).not.toBe(input);
      expect(next.season.points).toBe(points);
      expect(next.season.seasonIndex).toBe(2);
      expect(next.season.counters).toEqual(expectedCounters);
      expect(next.season.claimedGoalIds).toEqual([]);
      expect(next.season.claimedTierIds).toEqual([]);
      expect(next.season.history).toEqual([]);
      expect(next.rp).toEqual(input.rp);
      expect(rpEntries(next)).toEqual([]);
      expect(input).toEqual(before);
    },
  );

  it('accumulates points and counters across repeated actions', () => {
    const input = inSeason(2);
    const once = recordSeasonAction(input, 'daily_goal');
    const twice = recordSeasonAction(once, 'daily_goal');

    expect(twice.season.points).toBe(10);
    expect(twice.season.counters).toEqual({
      dailyGoals: 2,
      sprintRounds: 0,
      achievements: 0,
      relocations: 0,
    });
    expect(once.season.points).toBe(5);
    expect(once.season.counters.dailyGoals).toBe(1);
    expect(input.season.points).toBe(0);
    expect(input.season.counters.dailyGoals).toBe(0);

    const streak = recordSeasonAction(twice, 'daily_streak');
    const win = recordSeasonAction(streak, 'sprint_win');
    expect(win.season.points).toBe(50);
    expect(win.season.counters).toEqual(twice.season.counters);
  });

  it('leaves claimed ids, history, and the ledger untouched and emits no events payload', () => {
    const history: SeasonHistoryEntry[] = [
      { seasonIndex: 1, points: 40, rank: 3, rewardRp: 40 },
    ];
    const entry: RpEntry = { id: 4, at: NOW - 5_000, type: 'ad', amount: 5, source: 'ad:t1' };
    const input = makeSave(NOW, {
      season: {
        ...createSeasonState(2),
        claimedGoalIds: ['daily_goals'],
        claimedTierIds: ['tier_20'],
        history,
      },
      rp: { nextEntryId: 5, entries: [entry] },
    });
    const before = structuredClone(input);
    const next = recordSeasonAction(input, 'relocation');

    expect(next.season.claimedGoalIds).toEqual(['daily_goals']);
    expect(next.season.claimedTierIds).toEqual(['tier_20']);
    expect(next.season.history).toEqual(history);
    expect(next.rp).toEqual({ nextEntryId: 5, entries: [entry] });
    expect(rpEntries(next)).toEqual([entry]);
    expect(next.season.counters.relocations).toBe(1);
    expect('events' in next).toBe(false);
    expect(input).toEqual(before);
  });

  it('never mutates the base fixture or its nested season objects', () => {
    const before = structuredClone(base);
    const next = recordSeasonAction(base, 'relocation');

    expect(next).not.toBe(base);
    expect(next.season).not.toBe(base.season);
    expect(next.season.counters).not.toBe(base.season.counters);
    expect(base).toEqual(before);
    expect(next.season.points).toBe(25);
    expect(next.season.counters.relocations).toBe(1);
  });
});

describe('seasonGoalProgress', () => {
  it('lists the three active goals in rotation order for season 0', () => {
    expect(seasonGoalProgress(inSeason(0)).map((goal) => goal.def.id)).toEqual([
      'daily_goals',
      'sprint_rounds',
      'achievements',
    ]);
  });

  it('rotates the active goals by one each season', () => {
    expect(seasonGoalProgress(inSeason(1)).map((goal) => goal.def.id)).toEqual([
      'sprint_rounds',
      'achievements',
      'relocations',
    ]);
    expect(seasonGoalProgress(inSeason(3)).map((goal) => goal.def.id)).toEqual([
      'relocations',
      'daily_goals',
      'sprint_rounds',
    ]);
    expect(seasonGoalProgress(inSeason(4)).map((goal) => goal.def.id)).toEqual([
      'daily_goals',
      'sprint_rounds',
      'achievements',
    ]);
  });

  it('reads progress from counters and marks claimable only at or above target', () => {
    const save = inSeason(0, {
      counters: counters({ dailyGoals: 4, sprintRounds: 6, achievements: 2 }),
      claimedGoalIds: ['achievements'],
    });
    expect(seasonGoalProgress(save)).toEqual([
      { def: SEASON_GOAL_DEFS.daily_goals, progress: 4, claimed: false, claimable: false },
      { def: SEASON_GOAL_DEFS.sprint_rounds, progress: 6, claimed: false, claimable: true },
      { def: SEASON_GOAL_DEFS.achievements, progress: 2, claimed: true, claimable: false },
    ]);

    const atTarget = inSeason(0, {
      counters: counters({ dailyGoals: 5, sprintRounds: 5, achievements: 1 }),
    });
    expect(seasonGoalProgress(atTarget).map((goal) => [goal.progress, goal.claimable])).toEqual([
      [5, true],
      [5, false],
      [1, false],
    ]);
  });

  it('ignores counters for goals not active this season', () => {
    const save = inSeason(3, {
      counters: counters({ dailyGoals: 5, sprintRounds: 6, achievements: 2, relocations: 0 }),
    });
    expect(seasonGoalProgress(save)).toEqual([
      { def: SEASON_GOAL_DEFS.relocations, progress: 0, claimed: false, claimable: false },
      { def: SEASON_GOAL_DEFS.daily_goals, progress: 5, claimed: false, claimable: true },
      { def: SEASON_GOAL_DEFS.sprint_rounds, progress: 6, claimed: false, claimable: true },
    ]);
  });
});

describe('claimSeasonGoal', () => {
  it('claims an active, reached goal for RP, bonus points, and an event', () => {
    const input = inSeason(0, {
      points: 25,
      counters: counters({ dailyGoals: 5 }),
    });
    const before = structuredClone(input);
    const result = claimSeasonGoal(input, 'daily_goals', NOW);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.events).toEqual([
      { type: 'seasonGoalClaimed', goalId: 'daily_goals', rp: 10, bonusPoints: 25 },
    ]);
    expect(result.state).not.toBe(input);
    expect(result.state.season.points).toBe(50);
    expect(result.state.season.claimedGoalIds).toEqual(['daily_goals']);
    expect(result.state.season.counters).toEqual(input.season.counters);
    expect(result.state.rp.nextEntryId).toBe(2);
    expect(rpEntries(result.state)).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 10,
        source: 'Season 1 goal daily_goals',
      },
    ]);
    expect(input).toEqual(before);
    expect(rpEntries(input)).toEqual([]);
  });

  it('rejects a goal below its target with no state change or events', () => {
    const input = inSeason(0, {
      points: 25,
      counters: counters({ dailyGoals: 4 }),
    });
    const before = structuredClone(input);
    const result = claimSeasonGoal(input, 'daily_goals', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-reached');
    expect(result.state).toBe(input);
    expect(result.events).toEqual([]);
    expect(rpEntries(result.state)).toEqual([]);
    expect(result.state.season.points).toBe(25);
    expect(input).toEqual(before);
  });

  it('rejects a goal that is not active this season even when its target is met', () => {
    const input = inSeason(0, {
      points: 25,
      counters: counters({ dailyGoals: 5, sprintRounds: 6, achievements: 2, relocations: 1 }),
    });
    const before = structuredClone(input);
    const result = claimSeasonGoal(input, 'relocations', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-active');
    expect(result.state).toBe(input);
    expect(result.events).toEqual([]);
    expect(rpEntries(result.state)).toEqual([]);
    expect(result.state.season.points).toBe(25);
    expect(result.state.season.claimedGoalIds).toEqual([]);
    expect(input).toEqual(before);
  });

  it('rejects an already-claimed goal without paying again', () => {
    const input = inSeason(0, {
      points: 25,
      counters: counters({ dailyGoals: 5 }),
    });
    const first = claimSeasonGoal(input, 'daily_goals', NOW);
    expect(first.ok).toBe(true);

    const second = claimSeasonGoal(first.state, 'daily_goals', NOW + 1_000);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-claimed');
    expect(second.state).toBe(first.state);
    expect(second.events).toEqual([]);
    expect(second.state.rp).toEqual(first.state.rp);
    expect(second.state.season.points).toBe(50);
    expect(second.state.season.claimedGoalIds).toEqual(['daily_goals']);
  });

  it('reports failure reasons in the pinned order', () => {
    const inactiveAndClaimed = inSeason(0, { claimedGoalIds: ['relocations'] });
    expect(claimSeasonGoal(inactiveAndClaimed, 'relocations', NOW).reason).toBe('not-active');

    const claimedBelowTarget = inSeason(0, { claimedGoalIds: ['daily_goals'] });
    const result = claimSeasonGoal(claimedBelowTarget, 'daily_goals', NOW);
    expect(result.reason).toBe('already-claimed');
    expect(result.state).toBe(claimedBelowTarget);
  });

  it.each([
    {
      goalId: 'sprint_rounds',
      seasonIndex: 0,
      counterKey: 'sprintRounds',
      target: 6,
      rp: 15,
      bonusPoints: 35,
    },
    {
      goalId: 'achievements',
      seasonIndex: 0,
      counterKey: 'achievements',
      target: 2,
      rp: 15,
      bonusPoints: 35,
    },
    {
      goalId: 'relocations',
      seasonIndex: 1,
      counterKey: 'relocations',
      target: 1,
      rp: 20,
      bonusPoints: 50,
    },
  ] as const)(
    'claims $goalId for $rp RP and $bonusPoints bonus points at its target',
    ({ goalId, seasonIndex, counterKey, target, rp, bonusPoints }) => {
      const atTargetCounters = counters();
      atTargetCounters[counterKey] = target;
      const belowCounters = counters();
      belowCounters[counterKey] = target - 1;

      const belowInput = inSeason(seasonIndex, { points: 10, counters: belowCounters });
      const below = claimSeasonGoal(belowInput, goalId, NOW);
      expect(below.ok).toBe(false);
      expect(below.reason).toBe('not-reached');
      expect(below.state).toBe(belowInput);
      expect(below.events).toEqual([]);
      expect(rpEntries(below.state)).toEqual([]);

      const input = inSeason(seasonIndex, { points: 10, counters: atTargetCounters });
      const before = structuredClone(input);
      const result = claimSeasonGoal(input, goalId, NOW);
      expect(result.ok).toBe(true);
      expect(result.state.season.points).toBe(10 + bonusPoints);
      expect(result.state.season.claimedGoalIds).toEqual([goalId]);
      expect(rpEntries(result.state)).toEqual([
        {
          id: 1,
          at: NOW,
          type: 'engagement',
          amount: rp,
          source: `Season ${String(seasonIndex + 1)} goal ${goalId}`,
        },
      ]);
      expect(result.events).toEqual([{ type: 'seasonGoalClaimed', goalId, rp, bonusPoints }]);
      expect(input).toEqual(before);
    },
  );
});

describe('season tiers', () => {
  it('matches the threshold and RP table', () => {
    expect(SEASON_TIER_DEFS.map((tier) => [tier.id, tier.threshold, tier.rp])).toEqual([
      ['tier_20', 20, 5],
      ['tier_50', 50, 10],
      ['tier_100', 100, 15],
      ['tier_175', 175, 20],
      ['tier_275', 275, 25],
      ['tier_400', 400, 35],
    ]);
    expect(SEASON_TIER_IDS).toEqual([
      'tier_20',
      'tier_50',
      'tier_100',
      'tier_175',
      'tier_275',
      'tier_400',
    ]);
  });

  it('rejects a tier below its threshold with no state change or events', () => {
    const input = inSeason(4, { points: 19 });
    const before = structuredClone(input);
    const result = claimSeasonTier(input, 'tier_20', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-reached');
    expect(result.state).toBe(input);
    expect(result.events).toEqual([]);
    expect(rpEntries(result.state)).toEqual([]);
    expect(input).toEqual(before);
  });

  it('claims tier_20 at 20 points for 5 RP without changing points', () => {
    const input = inSeason(4, { points: 20 });
    const before = structuredClone(input);
    const result = claimSeasonTier(input, 'tier_20', NOW);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.events).toEqual([{ type: 'seasonTierClaimed', tierId: 'tier_20', rp: 5 }]);
    expect(result.state.season.points).toBe(20);
    expect(result.state.season.claimedTierIds).toEqual(['tier_20']);
    expect(result.state.rp.nextEntryId).toBe(2);
    expect(rpEntries(result.state)).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 5,
        source: 'Season 5 tier tier_20',
      },
    ]);
    expect(input).toEqual(before);
  });

  it('claims tier_50 for 10 RP after tier_20 is claimed', () => {
    const input = inSeason(4, { points: 50, claimedTierIds: ['tier_20'] });
    const result = claimSeasonTier(input, 'tier_50', NOW);

    expect(result.ok).toBe(true);
    expect(result.events).toEqual([{ type: 'seasonTierClaimed', tierId: 'tier_50', rp: 10 }]);
    expect(result.state.season.points).toBe(50);
    expect(result.state.season.claimedTierIds).toEqual(['tier_20', 'tier_50']);
    expect(rpEntries(result.state)).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 10,
        source: 'Season 5 tier tier_50',
      },
    ]);
  });

  it('rejects tier_50 at 50 points when tier_20 is unclaimed as out-of-order', () => {
    const input = inSeason(4, { points: 50 });
    const before = structuredClone(input);
    const result = claimSeasonTier(input, 'tier_50', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('out-of-order');
    expect(result.state).toBe(input);
    expect(result.events).toEqual([]);
    expect(rpEntries(result.state)).toEqual([]);
    expect(result.state.season.claimedTierIds).toEqual([]);
    expect(result.state.season.points).toBe(50);
    expect(input).toEqual(before);
  });

  it('rejects claiming the same tier twice without paying again', () => {
    const first = claimSeasonTier(inSeason(4, { points: 20 }), 'tier_20', NOW);
    expect(first.ok).toBe(true);

    const second = claimSeasonTier(first.state, 'tier_20', NOW + 500);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-claimed');
    expect(second.state).toBe(first.state);
    expect(second.events).toEqual([]);
    expect(second.state.rp).toEqual(first.state.rp);
    expect(second.state.rp.nextEntryId).toBe(2);
    expect(rpEntries(second.state)).toEqual(rpEntries(first.state));
    expect(second.state.season.points).toBe(20);
    expect(second.state.season.claimedTierIds).toEqual(['tier_20']);
  });

  it('reports already-claimed before not-reached', () => {
    const input = inSeason(4, { points: 0, claimedTierIds: ['tier_20'] });
    const result = claimSeasonTier(input, 'tier_20', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('already-claimed');
    expect(result.state).toBe(input);
  });

  it('rejects tier_100 at 99 points with tiers 20 and 50 claimed as not-reached', () => {
    const input = inSeason(4, { points: 99, claimedTierIds: ['tier_20', 'tier_50'] });
    const before = structuredClone(input);
    const result = claimSeasonTier(input, 'tier_100', NOW);

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-reached');
    expect(result.state).toBe(input);
    expect(result.events).toEqual([]);
    expect(rpEntries(result.state)).toEqual([]);
    expect(input).toEqual(before);
  });

  it('reports progress and marks only the next reached tier claimable', () => {
    const next = seasonTierProgress(inSeason(4, { points: 50, claimedTierIds: ['tier_20'] }));
    expect(next.map((tier) => [tier.def.id, tier.claimed, tier.reached, tier.claimable])).toEqual([
      ['tier_20', true, true, false],
      ['tier_50', false, true, true],
      ['tier_100', false, false, false],
      ['tier_175', false, false, false],
      ['tier_275', false, false, false],
      ['tier_400', false, false, false],
    ]);

    const blocked = seasonTierProgress(inSeason(4, { points: 50 }));
    expect(blocked.map((tier) => tier.claimable)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(blocked[1]?.reached).toBe(true);
    expect(blocked[1]?.def.id).toBe('tier_50');

    const none = seasonTierProgress(inSeason(4, { points: 0 }));
    expect(none.every((tier) => !tier.reached && !tier.claimable)).toBe(true);
  });

  it('exposes the tier definitions in SEASON_TIER_DEFS order', () => {
    const progress = seasonTierProgress(inSeason(4));
    expect(progress.map((tier) => tier.def)).toEqual(SEASON_TIER_DEFS);
  });
});

describe('rolloverSeason', () => {
  it('archives the stored season at its final rank, rewards RP, and starts the target season', () => {
    const now = seasonStartMs(3);
    const input = inSeason(2, { points: 100000, history: [] });
    const before = structuredClone(input);
    const result = rolloverSeason(input, now);
    const archived = { seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 };

    expect(result.rolled).toBe(true);
    expect(result.archived).toEqual(archived);
    expect(result.events).toEqual([{ type: 'seasonRolled', seasonIndex: 3, previous: archived }]);
    expect(result.state.season).toEqual({ ...createSeasonState(3), history: [archived] });
    expect(result.state.rp).toEqual({
      nextEntryId: 2,
      entries: [
        {
          id: 1,
          at: now,
          type: 'engagement',
          amount: 100,
          source: 'Season 3 rank #1',
        },
      ],
    });
    expect(result.state.economy).toBe(input.economy);
    expect(input).toEqual(before);
  });

  it('pays 20 RP for a last-place rank 10 finish with source Season 3 rank #10', () => {
    const now = seasonStartMs(3);
    const input = inSeason(2, { points: 0 });
    const result = rolloverSeason(input, now);
    const archived = { seasonIndex: 2, points: 0, rank: 10, rewardRp: 20 };

    expect(result.rolled).toBe(true);
    expect(result.archived).toEqual(archived);
    expect(result.state.rp.entries).toEqual([
      {
        id: 1,
        at: now,
        type: 'engagement',
        amount: 20,
        source: 'Season 3 rank #10',
      },
    ]);
    expect(result.state.season.history).toEqual([archived]);
    expect(result.events).toEqual([{ type: 'seasonRolled', seasonIndex: 3, previous: archived }]);
  });

  it('does not roll over one millisecond before the season boundary', () => {
    const input = inSeason(2, { points: 500 });
    const before = structuredClone(input);
    const result = rolloverSeason(input, seasonEndMs(2) - 1);

    expect(result.rolled).toBe(false);
    expect(result.archived).toBeNull();
    expect(result.events).toEqual([]);
    expect(result.state).toBe(input);
    expect(result.state.rp).toBe(input.rp);
    expect(rpEntries(result.state)).toEqual([]);
    expect(input).toEqual(before);
  });

  it('does not roll over later in the same season', () => {
    const input = inSeason(2, { points: 75 });
    const result = rolloverSeason(input, seasonStartMs(2) + 20 * DAY_MS);

    expect(result.rolled).toBe(false);
    expect(result.archived).toBeNull();
    expect(result.events).toEqual([]);
    expect(result.state).toBe(input);
    expect(result.state.season.seasonIndex).toBe(2);
  });

  it('freezes a save whose stored season is ahead of the clock', () => {
    const input = inSeason(5, { points: 300 });
    const before = structuredClone(input);
    const result = rolloverSeason(input, seasonStartMs(2) + 10_000);

    expect(result.rolled).toBe(false);
    expect(result.archived).toBeNull();
    expect(result.events).toEqual([]);
    expect(result.state).toBe(input);
    expect(result.state.season.seasonIndex).toBe(5);
    expect(result.state.season.points).toBe(300);
    expect(rpEntries(result.state)).toEqual([]);
    expect(input).toEqual(before);
  });

  it('jumps multiple skipped seasons without archiving or compensating them', () => {
    const now = seasonStartMs(6) + 12_345;
    const input = inSeason(2, { points: 100000, history: [] });
    const result = rolloverSeason(input, now);
    const archived = { seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 };

    expect(result.rolled).toBe(true);
    expect(result.archived).toEqual(archived);
    expect(result.state.season).toEqual({ ...createSeasonState(6), history: [archived] });
    expect(result.state.season.history.map((entry) => entry.seasonIndex)).toEqual([2]);
    expect(result.state.rp.entries).toEqual([
      {
        id: 1,
        at: now,
        type: 'engagement',
        amount: 100,
        source: 'Season 3 rank #1',
      },
    ]);
    expect(result.state.rp.nextEntryId).toBe(2);
    expect(result.events).toEqual([{ type: 'seasonRolled', seasonIndex: 6, previous: archived }]);
  });

  it('is idempotent when applied again with the same clock', () => {
    const now = seasonStartMs(3);
    const first = rolloverSeason(inSeason(2, { points: 100000 }), now);
    expect(first.rolled).toBe(true);

    const second = rolloverSeason(first.state, now);
    expect(second.rolled).toBe(false);
    expect(second.archived).toBeNull();
    expect(second.events).toEqual([]);
    expect(second.state).toBe(first.state);
    expect(second.state.rp).toEqual(first.state.rp);
    expect(rpEntries(second.state)).toEqual(rpEntries(first.state));
    expect(second.state.season.history).toEqual(first.state.season.history);
  });

  it('caps history at SEASON_HISTORY_LIMIT and drops the oldest entry', () => {
    const previousHistory: SeasonHistoryEntry[] = Array.from(
      { length: SEASON_HISTORY_LIMIT },
      (_, seasonIndex) => ({
        seasonIndex,
        points: seasonIndex * 10,
        rank: 5,
        rewardRp: 20,
      }),
    );
    const input = inSeason(12, { points: 0, history: previousHistory });
    const before = structuredClone(input);
    const result = rolloverSeason(input, seasonStartMs(13));
    const archived = { seasonIndex: 12, points: 0, rank: 10, rewardRp: 20 };

    expect(result.archived).toEqual(archived);
    expect(result.state.season.history).toHaveLength(SEASON_HISTORY_LIMIT);
    expect(result.state.season.history).toEqual([...previousHistory.slice(1), archived]);
    expect(result.state.season.history[0]?.seasonIndex).toBe(1);
    expect(result.state.season.history.at(-1)).toEqual(archived);
    expect(input).toEqual(before);
    expect(input.season.history).toEqual(previousHistory);
  });

  it('preserves existing history and ledger entries and continues ledger ids', () => {
    const history: SeasonHistoryEntry[] = [
      { seasonIndex: 0, points: 200, rank: 2, rewardRp: 60 },
      { seasonIndex: 1, points: 80, rank: 4, rewardRp: 20 },
    ];
    const entries: RpEntry[] = [
      {
        id: 7,
        at: NOW - 20_000,
        type: 'engagement',
        amount: 10,
        source: 'Season 1 goal daily_goals',
      },
      {
        id: 8,
        at: NOW - 10_000,
        type: 'achievement',
        amount: 25,
        source: 'achievement:mg-first-lv25',
      },
    ];
    const input = makeSave(NOW, {
      season: { ...createSeasonState(2), points: 100000, history },
      rp: { nextEntryId: 9, entries },
    });
    const now = seasonStartMs(3);
    const result = rolloverSeason(input, now);
    const archived = { seasonIndex: 2, points: 100000, rank: 1, rewardRp: 100 };

    expect(result.state.season.history).toEqual([...history, archived]);
    expect(result.state.rp.nextEntryId).toBe(10);
    expect(result.state.rp.entries).toEqual([
      ...entries,
      { id: 9, at: now, type: 'engagement', amount: 100, source: 'Season 3 rank #1' },
    ]);
    expect(rpEntries(result.state).slice(0, 2).map((entry) => entry.id)).toEqual([7, 8]);
    expect(rpEntries(result.state).slice(0, 2).map((entry) => entry.source)).toEqual([
      'Season 1 goal daily_goals',
      'achievement:mg-first-lv25',
    ]);
    expect(rpEntries(result.state).slice(0, 2).map((entry) => entry.type)).toEqual([
      'engagement',
      'achievement',
    ]);
    expect(input.rp.nextEntryId).toBe(9);
    expect(rpEntries(input)).toEqual(entries);
  });
});
