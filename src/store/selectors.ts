/**
 * Snapshot selectors shared by the tab badges.
 *
 * Pure delegation only: every count comes from the `src/game/*` status
 * helpers, so the badges can never drift from the claim rules. Unknown goal
 * template ids in a hand-edited save simply do not badge.
 */

import { claimableAchievementIds } from '../game/achievements';
import { STAFF_SET_DEFS } from '../game/config';
import { goalStatus } from '../game/daily';
import { staffSetStatus } from '../game/staff';
import type { GameSnapshot } from '../game/types';

export interface ClaimableCounts {
  goals: number;
  sets: number;
  achievements: number;
  crewTotal: number;
}

/** Claimable daily goals, staff sets and achievements for the tab badges. */
export function selectClaimableCounts(snapshot: GameSnapshot): ClaimableCounts {
  const { save } = snapshot;

  let goals = 0;
  for (const goal of save.daily.goals) {
    try {
      if (goalStatus(save, goal.templateId).claimable) goals += 1;
    } catch {
      // Unknown template ids in a hand-edited save simply do not badge.
    }
  }

  let sets = 0;
  for (const set of STAFF_SET_DEFS) {
    if (staffSetStatus(save, set.id).canClaim) sets += 1;
  }

  const achievements = claimableAchievementIds(save).length;

  return { goals, sets, achievements, crewTotal: sets + achievements };
}

/** Field-wise equality so badge selectors do not churn on every tick. */
export function claimableCountsEqual(a: ClaimableCounts, b: ClaimableCounts): boolean {
  return (
    a.goals === b.goals &&
    a.sets === b.sets &&
    a.achievements === b.achievements &&
    a.crewTotal === b.crewTotal
  );
}
