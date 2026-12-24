/**
 * selectClaimableCounts: goal / staff-set / achievement counts must match the
 * pure helpers exactly, and crewTotal is sets + achievements.
 */
import { describe, expect, it } from 'vitest';
import { claimableAchievementIds } from '../../game/achievements';
import { STAFF_SET_DEFS } from '../../game/config';
import { goalStatus } from '../../game/daily';
import { staffSetStatus } from '../../game/staff';
import type { GameSnapshot } from '../../game/types';
import { createTestStore, makeSave } from '../../test/fixtures';
import { selectClaimableCounts } from '../selectors';

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

function snapshotWith(save: ReturnType<typeof makeSave>): GameSnapshot {
  const { store } = createTestStore({ save: makeSave(NOW) });
  const snapshot: GameSnapshot = { save, runtime: store.getSnapshot().runtime };
  store.dispose();
  return snapshot;
}

describe('selectClaimableCounts', () => {
  it('returns zeroes for a fresh save', () => {
    expect(selectClaimableCounts(snapshotWith(makeSave(NOW)))).toEqual({
      goals: 0,
      sets: 0,
      achievements: 0,
      crewTotal: 0,
    });
  });

  it('counts a claimable daily goal', () => {
    const save = makeSave(NOW, { daily: { counters: { taps: 10 } } });
    expect(goalStatus(save, 'taps').claimable).toBe(true);
    expect(selectClaimableCounts(snapshotWith(save))).toEqual({
      goals: 1,
      sets: 0,
      achievements: 0,
      crewTotal: 0,
    });
  });

  it('counts a claimable staff set', () => {
    const save = makeSave(NOW, {
      staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
    });
    expect(staffSetStatus(save, 'street-crew').canClaim).toBe(true);
    expect(selectClaimableCounts(snapshotWith(save))).toEqual({
      goals: 0,
      sets: 1,
      achievements: 0,
      crewTotal: 1,
    });
  });

  it('counts claimable achievements', () => {
    const save = makeSave(NOW, { sprint: { wins: 1 } });
    expect(claimableAchievementIds(save)).toEqual(['sprint-first-win']);
    expect(selectClaimableCounts(snapshotWith(save))).toEqual({
      goals: 0,
      sets: 0,
      achievements: 1,
      crewTotal: 1,
    });
  });

  it('combines goal, set and achievement counts with crewTotal = sets + achievements', () => {
    const save = makeSave(NOW, {
      daily: { counters: { taps: 10 } },
      staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
      sprint: { wins: 1, stage: 3 },
    });
    expect(STAFF_SET_DEFS.map((set) => staffSetStatus(save, set.id).canClaim)).toEqual([
      true,
      false,
    ]);
    expect(claimableAchievementIds(save)).toEqual(['sprint-first-win', 'sprint-stage-3']);
    expect(selectClaimableCounts(snapshotWith(save))).toEqual({
      goals: 1,
      sets: 1,
      achievements: 2,
      crewTotal: 3,
    });
  });

  it('does not count claimed goals, sets or achievements', () => {
    const save = makeSave(NOW, {
      daily: { counters: { taps: 10 }, claimedTemplateIds: ['taps'] },
      staff: {
        unlockedIds: ['cashier', 'baker', 'packer'],
        claimedSetIds: ['street-crew'],
      },
      sprint: { wins: 1 },
      achievements: { claimedIds: ['sprint-first-win'] },
    });
    expect(selectClaimableCounts(snapshotWith(save))).toEqual({
      goals: 0,
      sets: 0,
      achievements: 0,
      crewTotal: 0,
    });
  });
});
