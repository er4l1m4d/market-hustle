import { describe, expect, it } from 'vitest';
import { SPRINT_START_BANKROLLS } from '../config';
import { sprintQuota } from '../sprint';
import { simulateSprintRun } from '../sprintBot';
import type { SprintBotRoundResult, SprintBotRunResult } from '../sprintBot';

// Calibration snapshot at the tuned constants (SPRINT_BASE_QUOTAS
// [100, 500, 80_000], SPRINT_ROUND_RAMP [1, 1.05, 1.1], stage step 0.06):
// - competent 2 taps/s, stage 1: earned 136.225 / 723.8 / 124_234.5 against
//   quotas 100 / 525 / 88_000 (slack 36.225 / 198.8 / 36_234.5), finalScore
//   125_094.525, all three rounds cleared.
// - competent 2 taps/s, stage 5: same earnings against quotas 124 / 651 /
//   109_120 (slack 12.225 / 72.8 / 15_114.5), still all cleared.
// - naive 1 taps/s, stage 1: earned 65.625 against quota 100 in round 1, so it
//   fails immediately and later rounds are not simulated.

// --- Helpers --------------------------------------------------------------

function competent(stage: number): SprintBotRunResult {
  return simulateSprintRun(stage, { tapsPerSecond: 2, strategy: 'competent' });
}

/** The simulated result for one round, or a clear failure when it was skipped. */
function roundAt(result: SprintBotRunResult, index: number): SprintBotRoundResult {
  const round = result.rounds[index];
  if (round === undefined) throw new Error(`round ${String(index + 1)} was not simulated`);
  return round;
}

function lastRound(result: SprintBotRunResult): SprintBotRoundResult {
  const round = result.rounds[result.rounds.length - 1];
  if (round === undefined) throw new Error('no rounds were simulated');
  return round;
}

function runAt(runs: ReadonlyMap<number, SprintBotRunResult>, stage: number): SprintBotRunResult {
  const run = runs.get(stage);
  if (run === undefined) throw new Error(`stage ${String(stage)} was not simulated`);
  return run;
}

function valueAt(values: readonly number[], index: number): number {
  const value = values[index];
  if (value === undefined) throw new Error(`no value at ${String(index)}`);
  return value;
}

// --- Calibration bands ----------------------------------------------------

describe('sprint bot calibration bands', () => {
  it('clears all three stage-1 rounds as a competent 2 tap/s bot', () => {
    const result = competent(1);
    expect(result.clearedAll).toBe(true);
    expect(result.rounds).toHaveLength(3);
    expect(result.rounds.every((round) => round.cleared)).toBe(true);
  });

  it('fails at least one stage-1 round as a naive 1 tap/s bot', () => {
    const naive = simulateSprintRun(1, { tapsPerSecond: 1, strategy: 'naive' });
    expect(naive.clearedAll).toBe(false);
    expect(naive.rounds.some((round) => !round.cleared)).toBe(true);
  });

  it('tightens competent quota headroom with every stage for each round', () => {
    for (const round of [0, 1, 2]) {
      const slack = [1, 2, 3, 4, 5]
        .map((stage) => roundAt(competent(stage), round))
        .map((result) => result.earned - result.quota);
      for (let index = 1; index < slack.length; index += 1) {
        expect(valueAt(slack, index)).toBeLessThan(valueAt(slack, index - 1));
      }
    }
  });

  it('makes stage N harder than stage N-1 for every round', () => {
    const byStage = new Map([1, 2, 3, 4, 5].map((stage) => [stage, competent(stage)] as const));
    for (const round of [0, 1, 2]) {
      for (let stage = 2; stage <= 5; stage += 1) {
        const previous = roundAt(runAt(byStage, stage - 1), round);
        const current = roundAt(runAt(byStage, stage), round);
        expect(current.quota).toBeGreaterThan(previous.quota);
        expect(current.earned - current.quota).toBeLessThan(previous.earned - previous.quota);
      }
    }
  });
});

// --- Determinism ----------------------------------------------------------

describe('sprint bot determinism', () => {
  it('returns deeply equal results for identical arguments', () => {
    const args = { tapsPerSecond: 2, strategy: 'competent' } as const;
    expect(simulateSprintRun(3, args)).toEqual(simulateSprintRun(3, args));
  });

  it('does not depend on call order', () => {
    const first = simulateSprintRun(2, { tapsPerSecond: 1, strategy: 'naive' });
    simulateSprintRun(4, { tapsPerSecond: 2, strategy: 'competent' });
    const again = simulateSprintRun(2, { tapsPerSecond: 1, strategy: 'naive' });
    expect(again).toEqual(first);
  });
});

// --- Scoring and stop rules ----------------------------------------------

describe('sprint bot scoring', () => {
  it('never counts the starting bankroll as earned', () => {
    // One second, one tap, no income yet: the only gain is the flat tap coin.
    // Round 1 starts with a 25-coin bankroll, which must not leak into earned.
    const result = simulateSprintRun(1, {
      tapsPerSecond: 1,
      strategy: 'naive',
      maxSeconds: 1,
    });
    expect(SPRINT_START_BANKROLLS[0]).toBe(25);
    expect(roundAt(result, 0).earned).toBe(1);
    expect(result.finalScore).toBe(1);
  });

  it('sums earned across the simulated rounds into finalScore', () => {
    const result = competent(1);
    const total = result.rounds.reduce((sum, round) => sum + round.earned, 0);
    expect(result.finalScore).toBe(total);
  });

  it('stops after the first failed round and records only cleared ones before it', () => {
    const result = simulateSprintRun(1, { tapsPerSecond: 1, strategy: 'naive' });
    expect(result.rounds.length).toBeLessThan(3);
    expect(lastRound(result).cleared).toBe(false);
    expect(result.rounds.slice(0, -1).every((round) => round.cleared)).toBe(true);
    expect(result.clearedAll).toBe(false);
  });

  it('honours a shorter maxSeconds and reports the real quota', () => {
    const options = { tapsPerSecond: 2, strategy: 'competent', maxSeconds: 10 } as const;
    const short = simulateSprintRun(1, options);
    expect(short).toEqual(simulateSprintRun(1, options));
    expect(roundAt(short, 0).quota).toBe(sprintQuota(0, 1));
  });
});
