import { describe, expect, it } from 'vitest';
import { localDateKey } from '../calendar';
import {
  BUSINESS_BASE_COSTS,
  BUSINESS_BASE_INCOME,
  CONSTANTS,
  SPRINT_START_BANKROLLS,
} from '../config';
import { isCalendarFrozen } from '../daily';
import {
  beginSprintRound,
  createSprintRound,
  expireSprintRound,
  pauseSprintRun,
  resumeSprintRun,
  runScore,
  sprintBulkCost,
  sprintBuy,
  sprintIncomePerSec,
  sprintMaxAffordableLevels,
  sprintNextCost,
  sprintQuota,
  sprintTap,
  startNextSprintRound,
  startSprintRun,
  tickSprintTimer,
} from '../sprint';
import type { BuyMode, GameEvent, SaveV1, SprintRun } from '../types';
import { makeSave } from '../../test/fixtures';

// --- Helpers --------------------------------------------------------------

const NOW = new Date(2027, 0, 5, 12).getTime();
const TODAY = localDateKey(NOW);
const YESTERDAY_NOW = new Date(2027, 0, 4, 12).getTime();

const ROUND_INDEXES = [0, 1, 2] as const;
const TIER_COUNT = BUSINESS_BASE_COSTS.length;
const COST_GROWTH = 1.15;

function playingRun(stage = 1): SprintRun {
  return beginSprintRound(startSprintRun(stage));
}

function withRound(run: SprintRun, patch: Partial<SprintRun['round']>): SprintRun {
  return { ...run, round: { ...run.round, ...patch } };
}

function richRun(coins: number, stage = 1): SprintRun {
  return withRound(playingRun(stage), { coins });
}

function expiring(run: SprintRun): SprintRun {
  return { ...run, timeRemainingMs: 0 };
}

function roundEarned(run: SprintRun, earned: number): SprintRun {
  return withRound(run, { earned });
}

/** Main-game slices that a Sprint result must never rewrite. */
function mainSlices(save: SaveV1): unknown {
  return {
    meta: save.meta,
    onboarding: save.onboarding,
    settings: save.settings,
    economy: save.economy,
    boost: save.boost,
    ads: save.ads,
    rp: save.rp,
    streak: save.streak,
    achievementClaims: save.achievements.claimedIds,
    daily: {
      dayKey: save.daily.dayKey,
      bracketAtRoll: save.daily.bracketAtRoll,
      goals: save.daily.goals,
      claimedTemplateIds: save.daily.claimedTemplateIds,
    },
  };
}

function json<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Plays a full three-round Sprint to a win (or loss if quotas are missed). */
function playSprint(
  save: SaveV1,
  now: number,
): { save: SaveV1; run: SprintRun; events: GameEvent[] } {
  let state = save;
  let run = playingRun(state.sprint.stage);
  const events: GameEvent[] = [];

  for (let round = 0; round < CONSTANTS.SPRINT_ROUNDS; round += 1) {
    run = expiring(roundEarned(run, run.round.quota));
    const result = expireSprintRound(state, run, now);
    state = result.state;
    run = result.run;
    events.push(...result.events);
    if (run.phase === 'round_clear') run = startNextSprintRound(run);
  }

  return { save: state, run, events };
}

// --- Quota ----------------------------------------------------------------

describe('sprintQuota', () => {
  it('applies the round ramp to the stage-1 base quotas', () => {
    expect(sprintQuota(0, 1)).toBe(300);
    expect(sprintQuota(1, 1)).toBe(6825);
    expect(sprintQuota(2, 1)).toBe(1_210_000);
  });

  it('grows additively by 6% per stage', () => {
    expect(sprintQuota(0, 2)).toBe(Math.ceil(300 * 1 * 1.06));
    expect(sprintQuota(0, 2)).toBe(318);
    expect(sprintQuota(2, 10)).toBe(Math.ceil(1_100_000 * 1.1 * (1 + 0.06 * 9)));
    expect(sprintQuota(2, 10)).toBe(1_863_400);
  });

  it('is always a whole number', () => {
    for (const index of ROUND_INDEXES) {
      for (const stage of [1, 2, 3, 7, 25]) {
        expect(Number.isInteger(sprintQuota(index, stage))).toBe(true);
      }
    }
  });
});

// --- Round and run creation ----------------------------------------------

describe('createSprintRound and startSprintRun', () => {
  it('starts each round with its bankroll, zero levels and zero earned', () => {
    ROUND_INDEXES.forEach((roundIndex) => {
      const round = createSprintRound(roundIndex, 1);
      expect(round.roundIndex).toBe(roundIndex);
      expect(round.bankroll).toBe(SPRINT_START_BANKROLLS[roundIndex]);
      expect(round.coins).toBe(SPRINT_START_BANKROLLS[roundIndex]);
      expect(round.levels).toEqual(Array(TIER_COUNT).fill(0));
      expect(round.earned).toBe(0);
      expect(round.quota).toBe(sprintQuota(roundIndex, 1));
    });
    expect(SPRINT_START_BANKROLLS).toEqual([25, 25_000, 200_000_000]);
  });

  it('starts a run on round 0 in the intro phase with a full timer', () => {
    const run = startSprintRun(4);
    expect(run.stage).toBe(4);
    expect(run.roundIndex).toBe(0);
    expect(run.round.roundIndex).toBe(0);
    expect(run.phase).toBe('round_intro');
    expect(run.timeRemainingMs).toBe(60_000);
    expect(run.completedScore).toBe(0);
    expect(runScore(run)).toBe(0);
  });

  it('begins only from round_intro and never mutates the input', () => {
    const intro = startSprintRun(1);
    const begun = beginSprintRound(intro);
    expect(begun.phase).toBe('playing');
    expect(intro.phase).toBe('round_intro');
    expect(beginSprintRound(begun)).toBe(begun);
  });
});

// --- Temporary economy ----------------------------------------------------

describe('Sprint economy', () => {
  it('starts every tier at level 0 and lets all six be bought', () => {
    let run = richRun(1e15);
    for (let tier = 0; tier < TIER_COUNT; tier += 1) {
      const result = sprintBuy(run, tier, 1);
      expect(result.ok, `tier ${String(tier)}`).toBe(true);
      expect(result.run.round.levels[tier]).toBe(1);
      run = result.run;
    }
    for (const level of run.round.levels) expect(level).toBe(1);
  });

  it('prices with the base cost and 1.15^level, with no city or staff discount', () => {
    const run = richRun(1e15);
    for (let tier = 0; tier < TIER_COUNT; tier += 1) {
      expect(sprintNextCost(run, tier)).toBe(BUSINESS_BASE_COSTS[tier]);
    }

    const bought = sprintBuy(run, 0, 1);
    expect(bought.cost).toBeCloseTo(10, 10);
    expect(sprintNextCost(bought.run, 0)).toBeCloseTo(10 * COST_GROWTH, 10);
  });

  it('prices bulk buys as the geometric series', () => {
    const run = richRun(1e15);
    const first = sprintNextCost(run, 0);

    expect(sprintBulkCost(run, 0, 0)).toBe(0);
    expect(sprintBulkCost(run, 0, 3)).toBeCloseTo(
      (first * (COST_GROWTH ** 3 - 1)) / 0.15,
      8,
    );

    for (const mode of [10, 100] as const) {
      const result = sprintBuy(run, 0, mode);
      expect(result.ok).toBe(true);
      expect(result.levelsBought).toBe(mode);
      expect(result.cost).toBeCloseTo((first * (COST_GROWTH ** mode - 1)) / 0.15, 6);
      expect(result.run.round.levels[0]).toBe(mode);
    }
  });

  it('buys exactly one level with x1', () => {
    const result = sprintBuy(richRun(1e15), 2, 1);
    expect(result.ok).toBe(true);
    expect(result.levelsBought).toBe(1);
    expect(result.cost).toBeCloseTo(BUSINESS_BASE_COSTS[2], 8);
  });

  it('Max buys as many levels as the wallet affords, capped at 1000', () => {
    const run = richRun(1e15);
    const levels = sprintMaxAffordableLevels(run, 0);
    const result = sprintBuy(run, 0, 'max');
    expect(result.ok).toBe(true);
    expect(result.levelsBought).toBe(levels);
    expect(result.cost).toBeCloseTo(sprintBulkCost(run, 0, levels), 6);
    expect(result.run.round.coins).toBeGreaterThanOrEqual(0);

    expect(sprintMaxAffordableLevels(richRun(1e70), 0)).toBe(1000);
    expect(sprintMaxAffordableLevels(run, 99)).toBe(0);
  });

  it('Max stops at an exactly affordable boundary', () => {
    const exact = (10 * (COST_GROWTH ** 3 - 1)) / (COST_GROWTH - 1);
    expect(sprintMaxAffordableLevels(richRun(exact), 0)).toBe(3);
  });

  it('spends the wallet without touching earned or quota', () => {
    const run = richRun(1000);
    const result = sprintBuy(run, 0, 10);
    expect(result.ok).toBe(true);
    expect(result.run.round.coins).toBeCloseTo(1000 - result.cost, 8);
    expect(result.run.round.earned).toBe(run.round.earned);
    expect(result.run.round.quota).toBe(run.round.quota);
  });

  it('rejects by phase, tier, mode and affordability without changing the run', () => {
    const intro = startSprintRun(1);
    const phase = sprintBuy(intro, 0, 1);
    expect(phase).toMatchObject({ ok: false, reason: 'phase', cost: 0, levelsBought: 0 });
    expect(phase.run).toBe(intro);

    const run = playingRun(1);
    expect(sprintBuy(run, 6, 1).reason).toBe('tier');
    expect(sprintBuy(run, -1, 1).reason).toBe('tier');
    expect(sprintBuy(run, 1.5, 1).reason).toBe('tier');
    expect(sprintBuy(run, 0, 5 as BuyMode).reason).toBe('mode');

    const poor = sprintBuy(run, 1, 1);
    expect(poor.reason).toBe('unaffordable');
    expect(poor.run).toBe(run);
  });
});

// --- Income and tapping ---------------------------------------------------

describe('sprintIncomePerSec and sprintTap', () => {
  it('sums base income x level x milestone doubling with no multipliers', () => {
    expect(sprintIncomePerSec(playingRun(1))).toBe(0);

    const tier0 = withRound(playingRun(1), { levels: [1, 0, 0, 0, 0, 0] });
    expect(sprintIncomePerSec(tier0)).toBe(BUSINESS_BASE_INCOME[0]);

    const tier5 = withRound(playingRun(1), { levels: [0, 0, 0, 0, 0, 2] });
    expect(sprintIncomePerSec(tier5)).toBe(BUSINESS_BASE_INCOME[5] * 2);

    const level25 = withRound(playingRun(1), { levels: [25, 0, 0, 0, 0, 0] });
    expect(sprintIncomePerSec(level25)).toBe(BUSINESS_BASE_INCOME[0] * 25 * 2);

    const mixed = withRound(playingRun(1), { levels: [3, 1, 0, 0, 0, 0] });
    expect(sprintIncomePerSec(mixed)).toBe(
      BUSINESS_BASE_INCOME[0] * 3 + BUSINESS_BASE_INCOME[1],
    );
  });

  it('credits 1 + 5% income to both the wallet and earned', () => {
    const run = withRound(playingRun(1), { levels: [1, 0, 0, 0, 0, 0] });
    const result = sprintTap(run);
    const gain = 1 + 0.05 * BUSINESS_BASE_INCOME[0];

    expect(result.gain).toBeCloseTo(gain, 10);
    expect(result.run.round.coins).toBeCloseTo(run.round.coins + gain, 10);
    expect(result.run.round.earned).toBeCloseTo(gain, 10);
    expect(run.round.earned).toBe(0);
  });

  it('does nothing outside the playing phase', () => {
    const intro = startSprintRun(1);
    expect(sprintTap(intro)).toEqual({ run: intro, gain: 0 });
    expect(sprintTap(intro).run).toBe(intro);
  });
});

// --- Timer and pause ------------------------------------------------------

describe('timer and pause', () => {
  it('counts the timer down only while playing', () => {
    const run = playingRun(1);
    expect(tickSprintTimer(run, 1000).timeRemainingMs).toBe(59_000);
    expect(run.timeRemainingMs).toBe(60_000);

    const paused = pauseSprintRun(run);
    expect(tickSprintTimer(paused, 1000)).toBe(paused);
    expect(tickSprintTimer(startSprintRun(1), 1000).timeRemainingMs).toBe(60_000);
  });

  it('ignores a negative or non-finite delta and clamps at zero', () => {
    const run = playingRun(1);
    expect(tickSprintTimer(run, -500)).toBe(run);
    expect(tickSprintTimer(run, Number.NaN)).toBe(run);
    expect(tickSprintTimer(run, 70_000).timeRemainingMs).toBe(0);
    expect(tickSprintTimer(tickSprintTimer(run, 30_000), 30_000).timeRemainingMs).toBe(0);
  });

  it('pauses and resumes only from the matching phase', () => {
    const run = playingRun(1);
    const paused = pauseSprintRun(run);
    expect(paused.phase).toBe('paused');
    expect(pauseSprintRun(paused)).toBe(paused);
    expect(resumeSprintRun(paused).phase).toBe('playing');
    expect(resumeSprintRun(run)).toBe(run);
    expect(pauseSprintRun(startSprintRun(1)).phase).toBe('round_intro');
  });

  it('blocks tap and buy while paused', () => {
    const paused = pauseSprintRun(richRun(1e15));
    expect(sprintTap(paused).gain).toBe(0);
    expect(sprintBuy(paused, 0, 1).reason).toBe('phase');
  });
});

// --- runScore -------------------------------------------------------------

describe('runScore', () => {
  it('adds the live round only while it is not yet banked', () => {
    const intro = startSprintRun(1);
    expect(runScore(intro)).toBe(0);

    const playing = roundEarned(playingRun(1), 42);
    expect(runScore(playing)).toBe(42);
    expect(runScore({ ...playing, completedScore: 100 })).toBe(142);

    const paused = pauseSprintRun(playing);
    expect(runScore(paused)).toBe(42);

    const lost = { ...playing, phase: 'lost' as const };
    expect(runScore(lost)).toBe(42);

    expect(runScore({ ...playing, completedScore: 100, phase: 'round_clear' })).toBe(100);
    expect(runScore({ ...playing, completedScore: 100, phase: 'won' })).toBe(100);
  });
});

// --- expireSprintRound: no-ops -------------------------------------------

describe('expireSprintRound no-ops', () => {
  it('ignores runs that are not playing or still have time', () => {
    const save = makeSave(NOW);

    const intro = startSprintRun(1);
    const notPlaying = expireSprintRound(save, intro, NOW);
    expect(notPlaying).toMatchObject({ ok: false, events: [] });
    expect(notPlaying.state).toBe(save);
    expect(notPlaying.run).toBe(intro);

    const running = playingRun(1);
    const notExpired = expireSprintRound(save, running, NOW);
    expect(notExpired.ok).toBe(false);
    expect(notExpired.state).toBe(save);
    expect(notExpired.run).toBe(running);
  });
});

// --- expireSprintRound: loss --------------------------------------------

describe('expireSprintRound loss', () => {
  it('loses when earned is below quota and only records bestScore', () => {
    const save = makeSave(NOW);
    const before = mainSlices(save);
    const run = expiring(roundEarned(playingRun(1), 100));

    const result = expireSprintRound(save, run, NOW);

    expect(result.ok).toBe(true);
    expect(result.run.phase).toBe('lost');
    expect(result.run.completedScore).toBe(0);
    expect(runScore(result.run)).toBe(100);

    expect(result.state.sprint).toEqual({
      stage: 1,
      wins: 0,
      roundsPlayed: 1,
      bestScore: 100,
      winningDays: [],
    });
    expect(result.state.daily.counters.sprintRounds).toBe(1);
    expect(result.state.daily.counters.sprintWins).toBe(0);

    expect(result.events).toContainEqual({
      type: 'sprintLose',
      failedRound: 1,
      score: 100,
      bestScore: 100,
    });

    // Nothing outside the Sprint/daily-round counters changed.
    expect(mainSlices(result.state)).toEqual(before);
    expect(result.state.daily.counters).toEqual({
      ...save.daily.counters,
      sprintRounds: 1,
    });
  });

  it('keeps a higher stored bestScore and names the 1-based failed round', () => {
    const save = makeSave(NOW, { sprint: { bestScore: 5_000, wins: 2, stage: 4 } });
    const roundTwo = { ...playingRun(4), roundIndex: 1 as const, round: createSprintRound(1, 4) };
    const run = expiring(roundEarned(roundTwo, 50));

    const result = expireSprintRound(save, run, NOW);

    expect(result.run.phase).toBe('lost');
    expect(result.state.sprint.bestScore).toBe(5_000);
    expect(result.events).toContainEqual({
      type: 'sprintLose',
      failedRound: 2,
      score: 50,
      bestScore: 5_000,
    });
    expect(result.state.sprint.wins).toBe(2);
    expect(result.state.sprint.stage).toBe(4);
    expect(result.state.sprint.winningDays).toEqual([]);
  });

  it('treats earned within 1e-6 of quota as a clear', () => {
    const justShort = expiring(roundEarned(playingRun(1), 300 - 1e-3));
    expect(expireSprintRound(makeSave(NOW), justShort, NOW).run.phase).toBe('lost');

    const withinTolerance = expiring(roundEarned(playingRun(1), 300 - 5e-7));
    expect(expireSprintRound(makeSave(NOW), withinTolerance, NOW).run.phase).toBe('round_clear');
  });
});

// --- expireSprintRound: clear -------------------------------------------

describe('expireSprintRound clear', () => {
  it('banks the score once, keeps earned for display and emits a 1-based round', () => {
    const save = makeSave(NOW);
    const run = expiring(roundEarned(playingRun(1), 300));

    const result = expireSprintRound(save, run, NOW);

    expect(result.ok).toBe(true);
    expect(result.run.phase).toBe('round_clear');
    expect(result.run.completedScore).toBe(300);
    expect(result.run.round.earned).toBe(300);
    expect(runScore(result.run)).toBe(300);
    expect(result.events).toContainEqual({ type: 'sprintRoundClear', round: 1, score: 300 });
    expect(result.state.sprint.roundsPlayed).toBe(1);
    expect(result.state.daily.counters.sprintRounds).toBe(1);
  });

  it('starts the next round from round_clear with a fresh bankroll, quota and timer', () => {
    const cleared = expireSprintRound(
      makeSave(NOW),
      expiring(roundEarned(playingRun(1), 300)),
      NOW,
    ).run;

    const next = startNextSprintRound(cleared);
    expect(next.roundIndex).toBe(1);
    expect(next.round.roundIndex).toBe(1);
    expect(next.phase).toBe('playing');
    expect(next.timeRemainingMs).toBe(60_000);
    expect(next.round.bankroll).toBe(25_000);
    expect(next.round.coins).toBe(25_000);
    expect(next.round.quota).toBe(sprintQuota(1, 1));
    expect(next.completedScore).toBe(300);

    // Only from round_clear.
    const playing = playingRun(1);
    expect(startNextSprintRound(playing)).toBe(playing);
  });

  it('does not count a cleared round twice', () => {
    const cleared = expireSprintRound(
      makeSave(NOW),
      expiring(roundEarned(playingRun(1), 300)),
      NOW,
    );
    const again = expireSprintRound(cleared.state, cleared.run, NOW);
    expect(again.ok).toBe(false);
    expect(again.state).toBe(cleared.state);
    expect(again.run).toBe(cleared.run);
    expect(again.events).toEqual([]);
    expect(again.state.sprint.roundsPlayed).toBe(1);
    expect(again.state.daily.counters.sprintRounds).toBe(1);
  });
});

// --- expireSprintRound: win ---------------------------------------------

describe('expireSprintRound win', () => {
  it('wins after clearing all three rounds and advances persistent stage', () => {
    const result = playSprint(makeSave(NOW), NOW);
    const finalScore = sprintQuota(0, 1) + sprintQuota(1, 1) + sprintQuota(2, 1);

    expect(result.run.phase).toBe('won');
    expect(result.run.completedScore).toBe(finalScore);
    expect(runScore(result.run)).toBe(finalScore);

    expect(result.save.sprint).toEqual({
      stage: 2,
      wins: 1,
      roundsPlayed: 3,
      bestScore: finalScore,
      winningDays: [TODAY],
    });
    expect(result.save.daily.counters.sprintRounds).toBe(3);
    expect(result.save.daily.counters.sprintWins).toBe(1);
    expect(result.save.staff.unlockedIds).toContain('mechanic');

    const winEvents = result.events.filter((event) => event.type === 'sprintWin');
    expect(winEvents).toEqual([
      { type: 'sprintWin', score: finalScore, stage: 2, newBest: true },
    ]);
    const readyEvents = result.events.filter(
      (event) => event.type === 'achievementReady' && event.achievementId === 'sprint-first-win',
    );
    expect(readyEvents).toHaveLength(1);

    // Re-expiring the won run changes nothing.
    const again = expireSprintRound(result.save, result.run, NOW);
    expect(again.ok).toBe(false);
    expect(again.state).toBe(result.save);
    expect(again.run).toBe(result.run);
    expect(again.state.sprint.wins).toBe(1);
    expect(again.state.sprint.roundsPlayed).toBe(3);
  });

  it('records the same local day once across two wins', () => {
    const first = playSprint(makeSave(NOW), NOW);
    const second = playSprint(first.save, NOW);

    expect(first.save.sprint.winningDays).toEqual([TODAY]);
    expect(second.save.sprint.winningDays).toEqual([TODAY]);
    expect(second.save.sprint.wins).toBe(2);
    expect(second.save.sprint.stage).toBe(3);
    expect(second.save.daily.counters.sprintWins).toBe(2);
  });

  it('keeps the best score across a weaker later win', () => {
    const seeded = makeSave(NOW, { sprint: { bestScore: 99_999_999 } });
    const result = playSprint(seeded, NOW);
    expect(result.save.sprint.bestScore).toBe(99_999_999);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'sprintWin', newBest: false }),
    );
  });

  it('sorts winning days across distinct local days', () => {
    const first = playSprint(makeSave(NOW), NOW);
    const earlier = playSprint(first.save, YESTERDAY_NOW);
    expect(earlier.save.sprint.winningDays).toEqual(['2027-01-04', TODAY]);
  });

  it('leaves main-game economy, boost, rp and achievement claims untouched', () => {
    const save = makeSave(NOW);
    const before = mainSlices(save);
    const result = playSprint(save, NOW);

    expect(mainSlices(result.save)).toEqual(before);
    // Mechanic is the only staff unlock caused by the win.
    expect(result.save.staff).toEqual({ unlockedIds: ['mechanic'], claimedSetIds: [] });
    expect(result.save.achievements.claimedIds).toEqual([]);
  });
});

// --- Backwards calendar ---------------------------------------------------

describe('backwards calendar', () => {
  it('updates Sprint counters but freezes the daily Sprint counters', () => {
    const save = makeSave(NOW);
    expect(isCalendarFrozen(save, YESTERDAY_NOW)).toBe(true);

    const result = playSprint(save, YESTERDAY_NOW);

    expect(result.run.phase).toBe('won');
    expect(result.save.sprint).toEqual({
      stage: 2,
      wins: 1,
      roundsPlayed: 3,
      bestScore: sprintQuota(0, 1) + sprintQuota(1, 1) + sprintQuota(2, 1),
      winningDays: ['2027-01-04'],
    });
    expect(result.save.daily.counters.sprintRounds).toBe(0);
    expect(result.save.daily.counters.sprintWins).toBe(0);

    // No main-game slice changed besides the Mechanic unlock.
    const before = mainSlices(save);
    const after = mainSlices(result.save);
    expect(after).toEqual(before);
    expect(result.save.staff.unlockedIds).toEqual(['mechanic']);
  });

  it('still increments roundsPlayed on a loss while daily stays frozen', () => {
    const save = makeSave(NOW);
    const run = expiring(roundEarned(playingRun(1), 10));
    const result = expireSprintRound(save, run, YESTERDAY_NOW);

    expect(result.run.phase).toBe('lost');
    expect(result.state.sprint.roundsPlayed).toBe(1);
    expect(result.state.daily.counters.sprintRounds).toBe(0);
  });
});

// --- Immutability ---------------------------------------------------------

describe('immutability', () => {
  it('never mutates the input save or run', () => {
    const save = makeSave(NOW);
    const run = expiring(roundEarned(playingRun(1), 300));
    const saveSnapshot = json(save);
    const runSnapshot = json(run);

    expireSprintRound(save, run, NOW);

    expect(json(save)).toEqual(saveSnapshot);
    expect(json(run)).toEqual(runSnapshot);
  });
});
