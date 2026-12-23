/**
 * Staff collectibles: unlock conditions, perk aggregation and set bonuses.
 *
 * Staff unlock automatically when their condition is met; `reconcileStaffUnlocks`
 * persists the newly unlocked ids. Pure functions only: no clock, DOM or React.
 */

import { CONSTANTS, STAFF_DEFS, STAFF_SET_DEFS } from './config';
import { appendRp } from './rp';
import type { GameEvent, SaveV1, StaffId, StaffSetId } from './types';

export interface StaffCondition {
  current: number;
  target: number;
  met: boolean;
}

export interface StaffSetMemberStatus {
  id: StaffId;
  unlocked: boolean;
  /** True when this staff member's set bonus has been claimed. */
  claimed: boolean;
  condition: StaffCondition;
}

export interface StaffSetStatus {
  staff: StaffSetMemberStatus[];
  allUnlocked: boolean;
  claimed: boolean;
  canClaim: boolean;
}

export interface ClaimStaffSetResult {
  state: SaveV1;
  ok: boolean;
  reason?: 'not-complete' | 'already-claimed';
  events: GameEvent[];
}

function conditionValues(save: SaveV1, id: StaffId): { current: number; target: number } {
  switch (id) {
    case 'cashier':
      return { current: save.economy.counters.taps, target: 25 };
    case 'baker':
      return { current: save.economy.bestLevelByTier[1] ?? 0, target: 10 };
    case 'packer':
      return { current: save.economy.relocationCount, target: 1 };
    case 'mechanic':
      return { current: save.sprint.wins, target: 1 };
    case 'performer':
      return { current: save.economy.counters.adsWatched, target: 3 };
    case 'inventor':
      return { current: save.economy.relocationCount, target: 2 };
  }
}

/** Progress toward one staff member's unlock condition. */
export function staffCondition(save: SaveV1, id: StaffId): StaffCondition {
  const { current, target } = conditionValues(save, id);
  return { current, target, met: current >= target };
}

/** True when the staff id is already stored as unlocked (no re-evaluation). */
export function isStaffUnlocked(save: SaveV1, id: StaffId): boolean {
  return save.staff.unlockedIds.includes(id);
}

/**
 * Store every staff member whose condition is met, in config order
 * (`cashier`, `baker`, `packer`, `mechanic`, `performer`, `inventor`).
 * Idempotent: returns the same state object when nothing is newly unlocked.
 */
export function reconcileStaffUnlocks(save: SaveV1): { state: SaveV1; unlocked: StaffId[] } {
  const seen = new Set(save.staff.unlockedIds);
  const unlocked: StaffId[] = [];

  for (const def of STAFF_DEFS) {
    if (seen.has(def.id)) continue;
    if (!staffCondition(save, def.id).met) continue;
    seen.add(def.id);
    unlocked.push(def.id);
  }

  if (unlocked.length === 0) return { state: save, unlocked };

  return {
    state: {
      ...save,
      staff: { ...save.staff, unlockedIds: [...save.staff.unlockedIds, ...unlocked] },
    },
    unlocked,
  };
}

/** Number of unlocked cost-discount staff (Baker + Mechanic). */
export function costDiscountCount(save: SaveV1): number {
  let count = 0;
  for (const def of STAFF_DEFS) {
    if (def.perk === 'cheaper' && isStaffUnlocked(save, def.id)) count += 1;
  }
  return count;
}

/** Offline earnings cap: 8h base, +1h Packer, +2h Inventor, max 11h. */
export function offlineCapMs(save: SaveV1): number {
  let cap = CONSTANTS.OFFLINE_BASE_CAP_MS;
  if (isStaffUnlocked(save, 'packer')) cap += CONSTANTS.OFFLINE_PACKER_CAP_MS;
  if (isStaffUnlocked(save, 'inventor')) cap += CONSTANTS.OFFLINE_INVENTOR_CAP_MS;
  return Math.min(cap, CONSTANTS.OFFLINE_MAX_CAP_MS);
}

/** Boost granted per completed ad: 60 min base, +10 min with Performer. */
export function adBoostDurationMs(save: SaveV1): number {
  const performerBonus = isStaffUnlocked(save, 'performer')
    ? CONSTANTS.AD_BOOST_PERFORMER_MS
    : 0;
  return CONSTANTS.AD_BOOST_BASE_MS + performerBonus;
}

/** Per-member and per-set status for the Crew tab. */
export function staffSetStatus(save: SaveV1, setId: StaffSetId): StaffSetStatus {
  const def = STAFF_SET_DEFS.find((set) => set.id === setId);
  if (!def) throw new RangeError(`Unknown staff set: ${setId}`);

  const claimed = save.staff.claimedSetIds.includes(setId);
  const staff = def.staffIds.map((id) => ({
    id,
    unlocked: isStaffUnlocked(save, id),
    claimed,
    condition: staffCondition(save, id),
  }));
  const allUnlocked = staff.every((member) => member.unlocked);

  return { staff, allUnlocked, claimed, canClaim: allUnlocked && !claimed };
}

/**
 * Claim a completed staff set's +25 RP bonus once. Appends one engagement
 * ledger entry and emits exactly one `staffSetClaimed` event (never a second
 * generic `rpClaimed`). Does not call `withProgress`, to avoid recursion.
 */
export function claimStaffSet(save: SaveV1, setId: StaffSetId, now: number): ClaimStaffSetResult {
  const def = STAFF_SET_DEFS.find((set) => set.id === setId);
  if (!def) throw new RangeError(`Unknown staff set: ${setId}`);

  if (save.staff.claimedSetIds.includes(setId)) {
    return { state: save, ok: false, reason: 'already-claimed', events: [] };
  }

  const status = staffSetStatus(save, setId);
  if (!status.allUnlocked) {
    return { state: save, ok: false, reason: 'not-complete', events: [] };
  }

  const withRp = appendRp(save, {
    type: 'engagement',
    amount: def.bonusRp,
    source: `staff-set:${setId}`,
    at: now,
  });
  const state: SaveV1 = {
    ...withRp,
    staff: { ...withRp.staff, claimedSetIds: [...withRp.staff.claimedSetIds, setId] },
  };

  return {
    state,
    ok: true,
    events: [{ type: 'staffSetClaimed', setId, rp: def.bonusRp }],
  };
}
