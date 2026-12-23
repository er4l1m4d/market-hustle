/**
 * Post-action progression: reconcile staff unlocks and announce achievements.
 *
 * `withProgress` runs after a store action has produced its own events. It
 * preserves the original event order (navigation/action events first), then
 * appends `staffUnlocked` for newly stored staff ids, then `achievementReady`
 * for achievements that became claimable in this transition (never repeated
 * while they stay claimable, never for claimed ids).
 *
 * Claim event contract for the claim helpers in this layer:
 * - `claimDailyGoal` / `claimStreak` (daily.ts, Task 7) emit one
 *   `rpClaimed { amount, source }` each.
 * - `claimStaffSet` emits one `staffSetClaimed { setId, rp }`.
 * - `claimAchievement` emits one `achievementClaimed { achievementId, rp }`.
 * No generic `rpClaimed` is emitted alongside a specific staff-set or
 * achievement claim event.
 */

import { claimableAchievementIds } from './achievements';
import { reconcileStaffUnlocks } from './staff';
import type { GameEvent, SaveV1 } from './types';

export function withProgress(
  prev: SaveV1,
  next: SaveV1,
  events: GameEvent[],
  // Part of the shared call signature; progress events are currently undated.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _now: number,
): { state: SaveV1; events: GameEvent[] } {
  const reconciled = reconcileStaffUnlocks(next);
  const mergedEvents: GameEvent[] = [...events];

  for (const staffId of reconciled.unlocked) {
    mergedEvents.push({ type: 'staffUnlocked', staffId });
  }

  const previouslyClaimable = new Set(claimableAchievementIds(prev));
  for (const achievementId of claimableAchievementIds(reconciled.state)) {
    if (!previouslyClaimable.has(achievementId)) {
      mergedEvents.push({ type: 'achievementReady', achievementId });
    }
  }

  return { state: reconciled.state, events: mergedEvents };
}
