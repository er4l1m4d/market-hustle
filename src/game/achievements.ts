/**
 * Achievements: lifetime/main-game conditions, progress and one-time claims.
 *
 * Pure functions only: no clock, DOM or React. Claims take an explicit `now`.
 */

import { ACHIEVEMENT_DEFS, ACHIEVEMENT_RP } from './config';
import { appendRp } from './rp';
import type { AchievementId, GameEvent, SaveV1 } from './types';

export interface AchievementProgress {
  current: number;
  target: number;
  met: boolean;
  claimed: boolean;
}

export interface ClaimAchievementResult {
  state: SaveV1;
  ok: boolean;
  reason?: 'not-met' | 'already-claimed';
  events: GameEvent[];
}

function conditionValues(save: SaveV1, id: AchievementId): { current: number; target: number } {
  switch (id) {
    case 'sprint-first-win':
      return { current: save.sprint.wins, target: 1 };
    case 'sprint-stage-3':
      return { current: save.sprint.stage, target: 3 };
    case 'sprint-stage-5':
      return { current: save.sprint.stage, target: 5 };
    case 'hustle-badge':
      return { current: save.sprint.winningDays.length, target: 5 };
    case 'mg-first-lv25':
      return { current: Math.max(0, ...save.economy.bestLevelByTier), target: 25 };
    case 'mg-first-relocation':
      return { current: save.economy.relocationCount, target: 1 };
    case 'mg-reach-neon-heights':
      return { current: save.economy.relocationCount, target: 2 };
    case 'mg-reach-pinevale':
      return { current: save.economy.relocationCount, target: 3 };
    case 'mg-reach-duskhaven':
      return { current: save.economy.relocationCount, target: 4 };
    case 'mg-reach-frostmere':
      return { current: save.economy.relocationCount, target: 5 };
  }
}

/** Global Company milestone: the player has reached Frostmere. */
export function hasGlobalCompany(save: SaveV1): boolean {
  return save.economy.relocationCount >= 5;
}

/** Progress toward one achievement, including its claimed flag. */
export function achievementProgress(save: SaveV1, id: AchievementId): AchievementProgress {
  const { current, target } = conditionValues(save, id);
  return {
    current,
    target,
    met: current >= target,
    claimed: save.achievements.claimedIds.includes(id),
  };
}

/** Met, unclaimed achievement ids in config order. */
export function claimableAchievementIds(save: SaveV1): AchievementId[] {
  return ACHIEVEMENT_DEFS.filter((def) => {
    const progress = achievementProgress(save, def.id);
    return progress.met && !progress.claimed;
  }).map((def) => def.id);
}

/**
 * Claim one completed achievement once. Appends one achievement ledger entry
 * and emits exactly one `achievementClaimed` event (never a second generic
 * `rpClaimed`). Does not call `withProgress`, to avoid recursion.
 */
export function claimAchievement(save: SaveV1, id: AchievementId, now: number): ClaimAchievementResult {
  if (save.achievements.claimedIds.includes(id)) {
    return { state: save, ok: false, reason: 'already-claimed', events: [] };
  }

  const progress = achievementProgress(save, id);
  if (!progress.met) {
    return { state: save, ok: false, reason: 'not-met', events: [] };
  }

  const rp = ACHIEVEMENT_RP[id];
  const withRp = appendRp(save, {
    type: 'achievement',
    amount: rp,
    source: `achievement:${id}`,
    at: now,
  });
  const state: SaveV1 = {
    ...withRp,
    achievements: { ...withRp.achievements, claimedIds: [...withRp.achievements.claimedIds, id] },
  };

  return { state, ok: true, events: [{ type: 'achievementClaimed', achievementId: id, rp }] };
}
