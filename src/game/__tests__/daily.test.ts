import { describe, expect, it } from 'vitest';
import { localDateKey } from '../calendar';
import { DAILY_TEMPLATE_DEFS } from '../config';
import {
  claimDailyGoal,
  claimStreak,
  dailyBracket,
  ensureCalendarDay,
  goalProgress,
  goalStatus,
  highestOwnedTierIndex,
  isCalendarFrozen,
  niceRound,
  rollDailyGoals,
  streakStatus,
} from '../daily';
import { rpBalance } from '../rp';
import type { DailyGoal, DailyTemplateId, SaveV1 } from '../types';
import { makeSave, type DeepPartialSave } from '../../test/fixtures';

const DAY_MS = 86_400_000;

/** Noon local time avoids DST edges when stepping whole days. */
function at(year: number, month: number, day: number, hour = 12): number {
  return new Date(year, month - 1, day, hour).getTime();
}

function dayKeyOf(year: number, month: number, day: number): string {
  return localDateKey(at(year, month, day));
}

const NOW = at(2027, 1, 5);
const TODAY_KEY = dayKeyOf(2027, 1, 5);

const ALL_TEMPLATE_IDS: readonly DailyTemplateId[] = DAILY_TEMPLATE_DEFS.map((def) => def.id);

const BASE_RP: Record<DailyTemplateId, number> = {
  taps: 5,
  buy_levels: 5,
  watch_ads: 5,
  offline_haul: 5,
  earn_coins: 8,
  boost_time: 8,
  sprint_rounds: 8,
  sprint_win: 12,
};

function templatesOf(goals: readonly DailyGoal[]): DailyTemplateId[] {
  return goals.map((goal) => goal.templateId);
}

/** Spec target table, written independently of the implementation. */
function expectedTarget(id: DailyTemplateId, bracket: number, baseIncome = 0): number {
  switch (id) {
    case 'taps':
      return 40 + 10 * Math.min(bracket, 10);
    case 'buy_levels':
      return 15 + 5 * Math.min(bracket, 8);
    case 'watch_ads':
      return 1 + Math.min(2, Math.floor(bracket / 3));
    case 'offline_haul':
      return 1;
    case 'earn_coins': {
      const raw = Math.max(100, baseIncome * (120 + 30 * Math.min(bracket, 10)));
      return raw === 0 ? 0 : Number(raw.toPrecision(2));
    }
    case 'boost_time':
      return (10 + 5 * Math.min(bracket, 4)) * 60_000;
    case 'sprint_rounds':
      return 1 + Math.min(2, Math.floor(bracket / 3));
    case 'sprint_win':
      return 1;
  }
}

/**
 * Rolls 120 consecutive days and returns every target seen per template.
 * With 360 draws over 8 templates each one is guaranteed to appear.
 */
function targetsByTemplate(
  overrides: DeepPartialSave = {},
): Map<DailyTemplateId, number[]> {
  const seen = new Map<DailyTemplateId, number[]>();
  for (let offset = 0; offset < 120; offset += 1) {
    const now = at(2027, 1, 1) + offset * DAY_MS;
    const save = makeSave(now, overrides);
    const dayKey = localDateKey(now);
    const { goals } = rollDailyGoals(save, dayKey);

    expect(goals).toHaveLength(3);
    expect(new Set(templatesOf(goals)).size).toBe(3);

    for (const goal of goals) {
      const targets = seen.get(goal.templateId);
      if (targets) targets.push(goal.target);
      else seen.set(goal.templateId, [goal.target]);
    }
  }
  return seen;
}

/** First rolled goal with the wanted template across 120 days; fails loudly if absent. */
function findRolledGoal(id: DailyTemplateId, overrides: DeepPartialSave = {}): DailyGoal {
  for (let offset = 0; offset < 120; offset += 1) {
    const now = at(2027, 1, 1) + offset * DAY_MS;
    const save = makeSave(now, overrides);
    const { goals } = rollDailyGoals(save, localDateKey(now));
    const goal = goals.find((candidate) => candidate.templateId === id);
    if (goal) return goal;
  }
  throw new Error(`template ${id} never rolled`);
}

describe('niceRound', () => {
  it('keeps zero and rounds to two significant digits', () => {
    expect(niceRound(0)).toBe(0);
    expect(niceRound(99)).toBe(99);
    expect(niceRound(150)).toBe(150);
    expect(niceRound(1234)).toBe(1200);
    expect(niceRound(738_000)).toBe(740_000);
    expect(niceRound(0.001234)).toBe(0.0012);
  });
});

describe('highestOwnedTierIndex and dailyBracket', () => {
  it('is 0 when no tier has ever been owned', () => {
    const save = makeSave(NOW);
    expect(highestOwnedTierIndex(save)).toBe(0);
    expect(dailyBracket(save)).toBe(0);
  });

  it('uses the largest best-owned tier index', () => {
    expect(highestOwnedTierIndex(makeSave(NOW, { economy: { bestLevelByTier: [0, 2, 0, 0, 0, 0] } }))).toBe(1);
    expect(highestOwnedTierIndex(makeSave(NOW, { economy: { bestLevelByTier: [0, 0, 0, 0, 0, 4] } }))).toBe(5);
  });

  it('adds relocationCount to the highest owned tier', () => {
    const save = makeSave(NOW, {
      economy: { relocationCount: 3, bestLevelByTier: [1, 0, 0, 0, 2, 0] },
    });
    expect(dailyBracket(save)).toBe(7);
  });
});

describe('rollDailyGoals', () => {
  it('is deterministic for the same seed and date', () => {
    const save = makeSave(NOW);
    expect(rollDailyGoals(save, TODAY_KEY)).toEqual(rollDailyGoals(save, TODAY_KEY));
  });

  it('rolls three distinct templates and changes with the date', () => {
    const save = makeSave(NOW);
    const today = rollDailyGoals(save, TODAY_KEY);
    const tomorrow = rollDailyGoals(save, '2027-01-06');

    expect(today.goals).toHaveLength(3);
    expect(new Set(templatesOf(today.goals)).size).toBe(3);
    expect(templatesOf(today.goals)).not.toEqual(templatesOf(tomorrow.goals));
  });

  it('stores the bracket at roll time', () => {
    const save = makeSave(NOW, {
      economy: { relocationCount: 2, bestLevelByTier: [0, 0, 0, 1, 0, 0] },
    });
    expect(rollDailyGoals(save, TODAY_KEY).bracketAtRoll).toBe(5);
  });

  it.each([0, 4, 10, 15])('matches the spec target and RP table for every template at B=%i', (bracket) => {
    const save = makeSave(NOW, { economy: { relocationCount: bracket } });
    expect(dailyBracket(save)).toBe(bracket);
    expect(rollDailyGoals(save, TODAY_KEY).bracketAtRoll).toBe(bracket);

    const seen = targetsByTemplate({ economy: { relocationCount: bracket } });

    for (const id of ALL_TEMPLATE_IDS) {
      const targets = seen.get(id);
      expect(targets, `template ${id} should be rolled at least once`).toBeDefined();
      for (const target of targets ?? []) {
        expect(target, `${id} target at B=${String(bracket)}`).toBe(expectedTarget(id, bracket));
      }
    }
  });

  it('pays base RP by difficulty plus min(B, 10)', () => {
    for (const bracket of [0, 4, 10, 15]) {
      for (let offset = 0; offset < 20; offset += 1) {
        const now = at(2027, 1, 1) + offset * DAY_MS;
        const { goals } = rollDailyGoals(
          makeSave(now, { economy: { relocationCount: bracket } }),
          localDateKey(now),
        );
        for (const goal of goals) {
          const def = DAILY_TEMPLATE_DEFS.find((candidate) => candidate.id === goal.templateId);
          expect(goal.difficulty).toBe(def?.difficulty);
          expect(goal.baseRp).toBe(def?.baseRp);
          expect(goal.rp).toBe(BASE_RP[goal.templateId] + Math.min(bracket, 10));
        }
      }
    }
  });

  it('uses unboosted income for earn_coins', () => {
    const overrides: DeepPartialSave = { economy: { levels: [0, 0, 0, 0, 1, 0] } };
    const boosted = findRolledGoal('earn_coins', {
      ...overrides,
      boost: { remainingMs: 60_000 },
    });
    const unboosted = findRolledGoal('earn_coins', overrides);

    // Tier 4 at level 1 earns 5000/s; boost would double it to 10000/s.
    expect(boosted.target).toBe(600_000);
    expect(unboosted.target).toBe(600_000);
    expect(boosted.target).not.toBe(1_200_000);
  });

  it('rounds earn_coins with niceRound', () => {
    // Tier 4 level 1 with a 23% permanent bonus: 6150/s x 120 = 738000 -> 740000.
    const goal = findRolledGoal('earn_coins', {
      economy: { levels: [0, 0, 0, 0, 1, 0], permanentBonusPct: 23 },
    });
    expect(goal.target).toBe(740_000);
  });

  it('survives a JSON round-trip', () => {
    const rolled = rollDailyGoals(makeSave(NOW), TODAY_KEY);
    expect(JSON.parse(JSON.stringify(rolled))).toEqual(rolled);
  });
});

describe('ensureCalendarDay', () => {
  it('does nothing on an equal day and returns the same save', () => {
    const save = makeSave(NOW);
    const result = ensureCalendarDay(save, NOW);

    expect(result.frozen).toBe(false);
    expect(result.rolled).toBe(false);
    expect(result.events).toEqual([]);
    expect(result.state).toBe(save);
  });

  it('rolls a later day: new goals, zero counters, cleared claims, ads reset', () => {
    const save = makeSave(NOW, {
      economy: { relocationCount: 3 },
      daily: {
        counters: {
          taps: 7,
          levelsBought: 2,
          coinsEarned: 10,
          adsWatched: 1,
          offlineHauls: 1,
          boostMs: 5_000,
          sprintRounds: 1,
          sprintWins: 1,
        },
        claimedTemplateIds: ['taps'],
      },
      ads: { watchedToday: 4 },
    });
    const tomorrow = at(2027, 1, 6);
    const tomorrowKey = dayKeyOf(2027, 1, 6);

    const result = ensureCalendarDay(save, tomorrow);

    expect(result.frozen).toBe(false);
    expect(result.rolled).toBe(true);
    expect(result.events).toEqual([{ type: 'dayRolled', dayKey: tomorrowKey }]);
    expect(result.state.daily.dayKey).toBe(tomorrowKey);
    expect(result.state.daily.bracketAtRoll).toBe(dailyBracket(save));
    expect(result.state.daily.goals).toEqual(rollDailyGoals(save, tomorrowKey).goals);
    expect(result.state.daily.counters).toEqual({
      taps: 0,
      levelsBought: 0,
      coinsEarned: 0,
      adsWatched: 0,
      offlineHauls: 0,
      boostMs: 0,
      sprintRounds: 0,
      sprintWins: 0,
    });
    expect(result.state.daily.claimedTemplateIds).toEqual([]);
    expect(result.state.ads).toEqual({ dayKey: tomorrowKey, watchedToday: 0 });

    // Immutability: the input save is untouched.
    expect(save.daily.dayKey).toBe(TODAY_KEY);
    expect(save.daily.counters.taps).toBe(7);
    expect(save.ads.watchedToday).toBe(4);

    // The rolled state is plain JSON data.
    expect(JSON.parse(JSON.stringify(result.state))).toEqual(result.state);
  });

  it('freezes when the device date is earlier than a stored key', () => {
    const save = makeSave(at(2027, 1, 5));
    const backwards = at(2027, 1, 4);

    expect(isCalendarFrozen(save, backwards)).toBe(true);
    const result = ensureCalendarDay(save, backwards);

    expect(result.frozen).toBe(true);
    expect(result.rolled).toBe(false);
    expect(result.events).toEqual([]);
    expect(result.state).toBe(save);
    expect(result.state.daily.dayKey).toBe('2027-01-05');
    expect(result.state.ads.dayKey).toBe('2027-01-05');
  });

  it('freezes against the latest of the daily and ads keys', () => {
    const save = makeSave(at(2027, 1, 5), { ads: { dayKey: '2027-01-06' } });

    expect(isCalendarFrozen(save, at(2027, 1, 5))).toBe(true);
    expect(isCalendarFrozen(save, at(2027, 1, 6))).toBe(false);
    expect(ensureCalendarDay(save, at(2027, 1, 5)).state).toBe(save);
  });

  it('resumes rolling once the date catches up', () => {
    const save = makeSave(at(2027, 1, 5));
    const frozen = ensureCalendarDay(save, at(2027, 1, 4));
    expect(frozen.frozen).toBe(true);

    const resumed = ensureCalendarDay(frozen.state, at(2027, 1, 6));
    expect(resumed.frozen).toBe(false);
    expect(resumed.rolled).toBe(true);
    expect(resumed.state.daily.dayKey).toBe('2027-01-06');
    expect(resumed.state.ads.dayKey).toBe('2027-01-06');
  });

  it('resets only the ads slice when only its day key is behind', () => {
    const now = at(2027, 1, 6);
    const save = makeSave(now, { ads: { dayKey: '2027-01-05', watchedToday: 4 } });

    const result = ensureCalendarDay(save, now);

    expect(result.rolled).toBe(false);
    expect(result.events).toEqual([]);
    expect(result.state.ads).toEqual({ dayKey: '2027-01-06', watchedToday: 0 });
    expect(result.state.daily).toBe(save.daily);
  });

  it('rolls only the daily slice when the ads key is already today', () => {
    const save = makeSave(NOW, {
      daily: { dayKey: '2027-01-04' },
      ads: { dayKey: TODAY_KEY, watchedToday: 4 },
    });

    const result = ensureCalendarDay(save, NOW);

    expect(result.rolled).toBe(true);
    expect(result.events).toEqual([{ type: 'dayRolled', dayKey: TODAY_KEY }]);
    expect(result.state.daily.dayKey).toBe(TODAY_KEY);
    expect(result.state.ads).toEqual({ dayKey: TODAY_KEY, watchedToday: 4 });
  });
});

describe('goalProgress and goalStatus', () => {
  it('maps every template to its daily counter', () => {
    const save = makeSave(NOW, {
      daily: {
        counters: {
          taps: 1,
          levelsBought: 2,
          adsWatched: 3,
          offlineHauls: 4,
          coinsEarned: 5,
          boostMs: 6,
          sprintRounds: 7,
          sprintWins: 8,
        },
      },
    });

    expect(goalProgress(save, 'taps')).toBe(1);
    expect(goalProgress(save, 'buy_levels')).toBe(2);
    expect(goalProgress(save, 'watch_ads')).toBe(3);
    expect(goalProgress(save, 'offline_haul')).toBe(4);
    expect(goalProgress(save, 'earn_coins')).toBe(5);
    expect(goalProgress(save, 'boost_time')).toBe(6);
    expect(goalProgress(save, 'sprint_rounds')).toBe(7);
    expect(goalProgress(save, 'sprint_win')).toBe(8);
  });

  it('is claimable only from the target and not once claimed', () => {
    const almost = makeSave(NOW, { daily: { counters: { taps: 9 } } });
    expect(goalStatus(almost, 'taps')).toMatchObject({
      current: 9,
      target: 10,
      claimable: false,
      claimed: false,
    });

    const complete = makeSave(NOW, { daily: { counters: { taps: 10 } } });
    expect(goalStatus(complete, 'taps')).toMatchObject({
      current: 10,
      target: 10,
      claimable: true,
      claimed: false,
    });
    expect(goalStatus(complete, 'taps').goal.templateId).toBe('taps');

    const claimed = makeSave(NOW, {
      daily: { counters: { taps: 12 }, claimedTemplateIds: ['taps'] },
    });
    expect(goalStatus(claimed, 'taps')).toMatchObject({ claimable: false, claimed: true });
  });

  it('throws for an unknown template', () => {
    expect(() => goalStatus(makeSave(NOW), 'nope' as DailyTemplateId)).toThrow(RangeError);
  });
});

describe('claimDailyGoal', () => {
  it('appends engagement RP once and marks the goal claimed', () => {
    const save = makeSave(NOW, { daily: { counters: { taps: 10 } } });

    const result = claimDailyGoal(save, 'taps', NOW);

    expect(result.ok).toBe(true);
    expect(result.events).toEqual([
      { type: 'rpClaimed', amount: 5, source: `daily-goal:${TODAY_KEY}:taps` },
    ]);
    expect(result.state.rp.entries).toEqual([
      { id: 1, at: NOW, type: 'engagement', amount: 5, source: `daily-goal:${TODAY_KEY}:taps` },
    ]);
    expect(result.state.rp.nextEntryId).toBe(2);
    expect(result.state.daily.claimedTemplateIds).toEqual(['taps']);
    expect(rpBalance(result.state)).toBe(5);

    // The input save is untouched.
    expect(save.rp.entries).toEqual([]);
    expect(save.daily.claimedTemplateIds).toEqual([]);
  });

  it('rejects a second claim and leaves the balance unchanged', () => {
    const first = claimDailyGoal(makeSave(NOW, { daily: { counters: { taps: 10 } } }), 'taps', NOW);
    const second = claimDailyGoal(first.state, 'taps', NOW);

    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-claimed');
    expect(second.events).toEqual([]);
    expect(second.state).toBe(first.state);
    expect(rpBalance(second.state)).toBe(5);
  });

  it('rejects incomplete goals', () => {
    const result = claimDailyGoal(makeSave(NOW), 'taps', NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-complete');
    expect(result.state.rp.entries).toEqual([]);
  });

  it('rejects unknown templates', () => {
    const result = claimDailyGoal(makeSave(NOW), 'sprint_win', NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-found');
  });

  it('rejects every claim while the calendar is frozen', () => {
    const save = makeSave(NOW, { daily: { counters: { taps: 10 } } });
    const result = claimDailyGoal(save, 'taps', at(2027, 1, 4));

    expect(result.ok).toBe(false);
    expect(result.reason).toBe('frozen');
    expect(result.state).toBe(save);
    expect(result.events).toEqual([]);
  });
});

describe('streakStatus', () => {
  it('starts at day 1 with a 5 RP reward', () => {
    expect(streakStatus(makeSave(NOW), NOW)).toEqual({
      cycleDay: 1,
      reward: 5,
      claimedToday: false,
      blockedBackwards: false,
    });
  });

  it('reports the claimed day today and the next reward tomorrow', () => {
    const claimed = claimStreak(makeSave(at(2027, 1, 1)), at(2027, 1, 1));

    expect(streakStatus(claimed.state, at(2027, 1, 1))).toMatchObject({
      cycleDay: 1,
      reward: 5,
      claimedToday: true,
      blockedBackwards: false,
    });
    expect(streakStatus(claimed.state, at(2027, 1, 2))).toMatchObject({
      cycleDay: 2,
      reward: 10,
      claimedToday: false,
      blockedBackwards: false,
    });
  });

  it('resets to day 1 after a missed day', () => {
    const claimed = claimStreak(makeSave(at(2027, 1, 1)), at(2027, 1, 1));
    expect(streakStatus(claimed.state, at(2027, 1, 3))).toMatchObject({ cycleDay: 1, reward: 5 });
  });

  it('blocks a backwards clock', () => {
    const save = makeSave(at(2027, 1, 10), {
      streak: { lastClaimDate: '2027-01-10', cycleDay: 3 },
    });
    expect(streakStatus(save, at(2027, 1, 9))).toMatchObject({
      cycleDay: 3,
      reward: 20,
      claimedToday: false,
      blockedBackwards: true,
    });
  });
});

describe('claimStreak', () => {
  it('walks the 7-day ladder, wraps to day 1, and appends one ledger entry per claim', () => {
    let save: SaveV1 = makeSave(at(2027, 1, 1));
    const rewards: number[] = [];

    for (let offset = 0; offset < 8; offset += 1) {
      const result = claimStreak(save, at(2027, 1, 1 + offset));
      expect(result.ok).toBe(true);
      rewards.push(result.reward);
      save = result.state;
    }

    expect(rewards).toEqual([5, 10, 20, 40, 80, 160, 320, 5]);
    expect(save.streak).toEqual({ lastClaimDate: '2027-01-08', cycleDay: 1 });
    expect(save.rp.entries.map((entry) => entry.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(save.rp.entries.map((entry) => entry.source)).toEqual([
      'streak:2027-01-01',
      'streak:2027-01-02',
      'streak:2027-01-03',
      'streak:2027-01-04',
      'streak:2027-01-05',
      'streak:2027-01-06',
      'streak:2027-01-07',
      'streak:2027-01-08',
    ]);
    expect(save.rp.entries.map((entry) => entry.type)).toEqual(Array(8).fill('engagement'));
    expect(save.rp.nextEntryId).toBe(9);
    expect(rpBalance(save)).toBe(640);
  });

  it('advances from the stored claimed day after a consecutive claim', () => {
    const save = makeSave(at(2027, 1, 5), {
      streak: { lastClaimDate: '2027-01-04', cycleDay: 5 },
    });
    const result = claimStreak(save, at(2027, 1, 5));

    expect(result.reward).toBe(160);
    expect(result.state.streak).toEqual({ lastClaimDate: '2027-01-05', cycleDay: 6 });
  });

  it('rejects a same-day double claim', () => {
    const now = at(2027, 1, 1);
    const first = claimStreak(makeSave(now), now);
    const second = claimStreak(first.state, now);

    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-claimed');
    expect(second.reward).toBe(0);
    expect(second.events).toEqual([]);
    expect(second.state).toBe(first.state);
    expect(rpBalance(second.state)).toBe(5);
  });

  it('rejects a backwards clock until the date catches up', () => {
    const save = makeSave(at(2027, 1, 10), {
      streak: { lastClaimDate: '2027-01-10', cycleDay: 3 },
    });

    const backwards = claimStreak(save, at(2027, 1, 9));
    expect(backwards.ok).toBe(false);
    expect(backwards.reason).toBe('backwards');
    expect(backwards.reward).toBe(0);
    expect(backwards.state).toBe(save);

    expect(claimStreak(save, at(2027, 1, 10)).reason).toBe('already-claimed');

    const next = claimStreak(save, at(2027, 1, 11));
    expect(next.ok).toBe(true);
    expect(next.reward).toBe(40);
    expect(next.state.streak).toEqual({ lastClaimDate: '2027-01-11', cycleDay: 4 });
  });

  it('emits one rpClaimed event and never mutates the input', () => {
    const save = makeSave(at(2027, 1, 1));
    const result = claimStreak(save, at(2027, 1, 1));

    expect(result.events).toEqual([
      { type: 'rpClaimed', amount: 5, source: 'streak:2027-01-01' },
    ]);
    expect(save.streak).toEqual({ lastClaimDate: null, cycleDay: 1 });
    expect(save.rp.entries).toEqual([]);
  });
});
