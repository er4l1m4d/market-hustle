import { describe, expect, it } from 'vitest';
import {
  adBoostDurationMs,
  claimStaffSet,
  costDiscountCount,
  isStaffUnlocked,
  offlineCapMs,
  reconcileStaffUnlocks,
  staffCondition,
  staffSetStatus,
} from '../staff';
import { withProgress } from '../progress';
import type { GameEvent, StaffId } from '../types';
import { makeSave, type DeepPartialSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();
const HOUR = 60 * 60 * 1000;

function withStaff(...ids: StaffId[]) {
  return makeSave(NOW, { staff: { unlockedIds: ids, claimedSetIds: [] } });
}

interface ThresholdCase {
  id: StaffId;
  below: DeepPartialSave;
  at: DeepPartialSave;
}

const THRESHOLDS: ThresholdCase[] = [
  { id: 'cashier', below: { economy: { counters: { taps: 24 } } }, at: { economy: { counters: { taps: 25 } } } },
  {
    id: 'baker',
    below: { economy: { bestLevelByTier: [0, 9, 0, 0, 0, 0] } },
    at: { economy: { bestLevelByTier: [0, 10, 0, 0, 0, 0] } },
  },
  { id: 'packer', below: { economy: { relocationCount: 0 } }, at: { economy: { relocationCount: 1 } } },
  { id: 'mechanic', below: { sprint: { wins: 0 } }, at: { sprint: { wins: 1 } } },
  { id: 'performer', below: { economy: { counters: { adsWatched: 2 } } }, at: { economy: { counters: { adsWatched: 3 } } } },
  { id: 'inventor', below: { economy: { relocationCount: 1 } }, at: { economy: { relocationCount: 2 } } },
];

describe.each(THRESHOLDS)('$id condition', ({ id, below, at }) => {
  it('is not met one below the threshold', () => {
    const condition = staffCondition(makeSave(NOW, below), id);
    expect(condition.met).toBe(false);
    expect(condition.current).toBe(condition.target - 1);
  });

  it('is met exactly at the threshold', () => {
    const condition = staffCondition(makeSave(NOW, at), id);
    expect(condition.met).toBe(true);
    expect(condition.current).toBe(condition.target);
  });
});

describe('reconcileStaffUnlocks', () => {
  it('unlocks every met condition in config order', () => {
    const save = makeSave(NOW, {
      economy: {
        counters: { taps: 25, adsWatched: 3 },
        relocationCount: 2,
        bestLevelByTier: [0, 10, 0, 0, 0, 0],
      },
      sprint: { wins: 1 },
    });
    const result = reconcileStaffUnlocks(save);
    expect(result.unlocked).toEqual([
      'cashier',
      'baker',
      'packer',
      'mechanic',
      'performer',
      'inventor',
    ]);
    expect(result.state.staff.unlockedIds).toEqual([...result.unlocked]);
    expect(result.state.staff.unlockedIds).not.toBe(save.staff.unlockedIds);
    expect(save.staff.unlockedIds).toEqual([]);
  });

  it('is idempotent once staff are stored', () => {
    const first = reconcileStaffUnlocks(makeSave(NOW, { economy: { counters: { taps: 25 } } }));
    expect(first.unlocked).toEqual(['cashier']);

    const second = reconcileStaffUnlocks(first.state);
    expect(second.unlocked).toEqual([]);
    expect(second.state.staff.unlockedIds).toEqual(['cashier']);
  });

  it('returns the same state when nothing unlocks', () => {
    const save = makeSave(NOW);
    const result = reconcileStaffUnlocks(save);
    expect(result.unlocked).toEqual([]);
    expect(result.state).toBe(save);
  });
});

describe('isStaffUnlocked', () => {
  it('reads the stored unlock list without re-evaluating conditions', () => {
    expect(isStaffUnlocked(makeSave(NOW), 'cashier')).toBe(false);
    expect(isStaffUnlocked(withStaff('cashier'), 'cashier')).toBe(true);
    expect(
      isStaffUnlocked(makeSave(NOW, { economy: { counters: { taps: 25 } } }), 'cashier'),
    ).toBe(false);
  });
});

describe('costDiscountCount', () => {
  it('counts unlocked discount staff only', () => {
    expect(costDiscountCount(makeSave(NOW))).toBe(0);
    expect(costDiscountCount(withStaff('cashier'))).toBe(0);
    expect(costDiscountCount(withStaff('baker'))).toBe(1);
    expect(costDiscountCount(withStaff('mechanic'))).toBe(1);
    expect(costDiscountCount(withStaff('baker', 'mechanic'))).toBe(2);
  });
});

describe('offlineCapMs', () => {
  it('starts at 8 hours and grows with offline staff up to 11 hours', () => {
    expect(offlineCapMs(makeSave(NOW))).toBe(8 * HOUR);
    expect(offlineCapMs(withStaff('packer'))).toBe(9 * HOUR);
    expect(offlineCapMs(withStaff('inventor'))).toBe(10 * HOUR);
    expect(offlineCapMs(withStaff('packer', 'inventor'))).toBe(11 * HOUR);
  });
});

describe('adBoostDurationMs', () => {
  it('is 60 minutes, or 70 with the Performer', () => {
    expect(adBoostDurationMs(makeSave(NOW))).toBe(60 * 60 * 1000);
    expect(adBoostDurationMs(withStaff('performer'))).toBe(70 * 60 * 1000);
  });
});

describe('staffSetStatus', () => {
  it('reports each member and whether the set can be claimed', () => {
    const locked = staffSetStatus(makeSave(NOW), 'street-crew');
    expect(locked.staff.map((member) => member.id)).toEqual(['cashier', 'baker', 'packer']);
    expect(locked.staff.every((member) => !member.unlocked && !member.claimed)).toBe(true);
    expect(locked.allUnlocked).toBe(false);
    expect(locked.claimed).toBe(false);
    expect(locked.canClaim).toBe(false);

    const ready = staffSetStatus(withStaff('cashier', 'baker', 'packer'), 'street-crew');
    expect(ready.staff.every((member) => member.unlocked)).toBe(true);
    expect(ready.allUnlocked).toBe(true);
    expect(ready.claimed).toBe(false);
    expect(ready.canClaim).toBe(true);
  });

  it('marks claimed sets and blocks a second claim', () => {
    const claimed = staffSetStatus(
      makeSave(NOW, {
        staff: { unlockedIds: ['cashier', 'baker', 'packer'], claimedSetIds: ['street-crew'] },
      }),
      'street-crew',
    );
    expect(claimed.claimed).toBe(true);
    expect(claimed.canClaim).toBe(false);
    expect(claimed.staff.every((member) => member.claimed)).toBe(true);
  });
});

describe('claimStaffSet', () => {
  it('rejects an incomplete set', () => {
    const result = claimStaffSet(withStaff('cashier', 'baker'), 'street-crew', NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-complete');
    expect(result.events).toEqual([]);
  });

  it('appends +25 engagement RP and emits exactly one staffSetClaimed event', () => {
    const result = claimStaffSet(withStaff('cashier', 'baker', 'packer'), 'street-crew', NOW);
    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.events).toEqual([{ type: 'staffSetClaimed', setId: 'street-crew', rp: 25 }]);
    expect(result.state.staff.claimedSetIds).toEqual(['street-crew']);
    expect(result.state.rp.entries).toEqual([
      { id: 1, at: NOW, type: 'engagement', amount: 25, source: 'staff-set:street-crew' },
    ]);
    expect(result.state.rp.nextEntryId).toBe(2);
  });

  it('does not claim the same set twice', () => {
    const first = claimStaffSet(withStaff('cashier', 'baker', 'packer'), 'street-crew', NOW);
    const second = claimStaffSet(first.state, 'street-crew', NOW);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-claimed');
    expect(second.events).toEqual([]);
    expect(second.state.rp.entries).toHaveLength(1);
  });
});

describe('withProgress staff unlocks', () => {
  it('emits staffUnlocked once when a purchase reaches Baker', () => {
    const prev = makeSave(NOW, { economy: { bestLevelByTier: [0, 9, 0, 0, 0, 0] } });
    const next = makeSave(NOW, { economy: { bestLevelByTier: [0, 10, 0, 0, 0, 0] } });
    const purchase: GameEvent = { type: 'purchase', tier: 1, levels: 1, cost: 100, sprint: false };

    const result = withProgress(prev, next, [purchase], NOW);

    expect(result.events).toEqual([purchase, { type: 'staffUnlocked', staffId: 'baker' }]);
    expect(result.state.staff.unlockedIds).toEqual(['baker']);
  });

  it('does not repeat staffUnlocked when the unlock is already stored', () => {
    const prev = makeSave(NOW, {
      staff: { unlockedIds: ['baker'], claimedSetIds: [] },
      economy: { bestLevelByTier: [0, 10, 0, 0, 0, 0] },
    });
    const next = makeSave(NOW, {
      staff: { unlockedIds: ['baker'], claimedSetIds: [] },
      economy: { bestLevelByTier: [0, 12, 0, 0, 0, 0] },
    });

    expect(withProgress(prev, next, [], NOW).events).toEqual([]);
  });
});
