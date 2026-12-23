import { describe, expect, it } from 'vitest';
import {
  achievementProgress,
  claimAchievement,
  claimableAchievementIds,
  hasGlobalCompany,
} from '../achievements';
import { withProgress } from '../progress';
import type { AchievementId } from '../types';
import { makeSave, type DeepPartialSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();

const FIVE_WINNING_DAYS = [
  '2027-01-01',
  '2027-01-02',
  '2027-01-03',
  '2027-01-04',
  '2027-01-05',
];

interface AchievementCase {
  id: AchievementId;
  rp: number;
  below: DeepPartialSave;
  at: DeepPartialSave;
}

const CASES: AchievementCase[] = [
  { id: 'sprint-first-win', rp: 20, below: { sprint: { wins: 0 } }, at: { sprint: { wins: 1 } } },
  { id: 'sprint-stage-3', rp: 20, below: { sprint: { stage: 2 } }, at: { sprint: { stage: 3 } } },
  { id: 'sprint-stage-5', rp: 30, below: { sprint: { stage: 4 } }, at: { sprint: { stage: 5 } } },
  {
    id: 'hustle-badge',
    rp: 50,
    below: { sprint: { winningDays: FIVE_WINNING_DAYS.slice(0, 4) } },
    at: { sprint: { winningDays: FIVE_WINNING_DAYS } },
  },
  {
    id: 'mg-first-lv25',
    rp: 10,
    below: { economy: { bestLevelByTier: [0, 0, 0, 0, 0, 24] } },
    at: { economy: { bestLevelByTier: [0, 0, 0, 0, 0, 25] } },
  },
  {
    id: 'mg-first-relocation',
    rp: 25,
    below: { economy: { relocationCount: 0 } },
    at: { economy: { relocationCount: 1 } },
  },
  {
    id: 'mg-reach-neon-heights',
    rp: 25,
    below: { economy: { relocationCount: 1 } },
    at: { economy: { relocationCount: 2 } },
  },
  {
    id: 'mg-reach-pinevale',
    rp: 35,
    below: { economy: { relocationCount: 2 } },
    at: { economy: { relocationCount: 3 } },
  },
  {
    id: 'mg-reach-duskhaven',
    rp: 50,
    below: { economy: { relocationCount: 3 } },
    at: { economy: { relocationCount: 4 } },
  },
  {
    id: 'mg-reach-frostmere',
    rp: 100,
    below: { economy: { relocationCount: 4 } },
    at: { economy: { relocationCount: 5 } },
  },
];

describe.each(CASES)('$id', ({ id, rp, below, at }) => {
  it('is not met one below the threshold', () => {
    const progress = achievementProgress(makeSave(NOW, below), id);
    expect(progress.met).toBe(false);
    expect(progress.current).toBe(progress.target - 1);
    expect(progress.claimed).toBe(false);
  });

  it('is met exactly at the threshold', () => {
    const progress = achievementProgress(makeSave(NOW, at), id);
    expect(progress.met).toBe(true);
    expect(progress.current).toBe(progress.target);
  });

  it(`claims once for exactly ${String(rp)} RP`, () => {
    const result = claimAchievement(makeSave(NOW, at), id, NOW);
    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.events).toEqual([{ type: 'achievementClaimed', achievementId: id, rp }]);
    expect(result.state.achievements.claimedIds).toEqual([id]);
    expect(result.state.rp.entries).toEqual([
      { id: 1, at: NOW, type: 'achievement', amount: rp, source: `achievement:${id}` },
    ]);
    expect(result.state.rp.nextEntryId).toBe(2);

    const again = claimAchievement(result.state, id, NOW);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-claimed');
    expect(again.events).toEqual([]);
    expect(again.state.rp.entries).toHaveLength(1);
  });
});

describe('claimAchievement guards', () => {
  it('does not claim before the condition is met', () => {
    const result = claimAchievement(makeSave(NOW), 'sprint-first-win', NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-met');
    expect(result.events).toEqual([]);
    expect(result.state.rp.entries).toEqual([]);
  });
});

describe('claimableAchievementIds', () => {
  it('is empty for a fresh save', () => {
    expect(claimableAchievementIds(makeSave(NOW))).toEqual([]);
  });

  it('lists every met unclaimed achievement in config order', () => {
    const save = makeSave(NOW, { economy: { relocationCount: 5 } });
    expect(claimableAchievementIds(save)).toEqual([
      'mg-first-relocation',
      'mg-reach-neon-heights',
      'mg-reach-pinevale',
      'mg-reach-duskhaven',
      'mg-reach-frostmere',
    ]);
  });

  it('excludes claimed ids', () => {
    const save = makeSave(NOW, {
      economy: { relocationCount: 5 },
      achievements: { claimedIds: ['mg-first-relocation'] },
    });
    expect(claimableAchievementIds(save)).not.toContain('mg-first-relocation');
  });
});

describe('hasGlobalCompany', () => {
  it('requires five relocations', () => {
    expect(hasGlobalCompany(makeSave(NOW))).toBe(false);
    expect(hasGlobalCompany(makeSave(NOW, { economy: { relocationCount: 4 } }))).toBe(false);
    expect(hasGlobalCompany(makeSave(NOW, { economy: { relocationCount: 5 } }))).toBe(true);
    expect(hasGlobalCompany(makeSave(NOW, { economy: { relocationCount: 9 } }))).toBe(true);
  });
});

describe('withProgress achievement readiness', () => {
  it('emits achievementReady only for newly claimable achievements', () => {
    const prev = makeSave(NOW, { economy: { relocationCount: 1 } });
    const next = makeSave(NOW, { economy: { relocationCount: 2 } });

    const events = withProgress(prev, next, [], NOW).events;

    expect(events.filter((event) => event.type === 'achievementReady')).toEqual([
      { type: 'achievementReady', achievementId: 'mg-reach-neon-heights' },
    ]);
    expect(events).toContainEqual({ type: 'staffUnlocked', staffId: 'inventor' });
  });

  it('does not repeat achievementReady while the achievement stays claimable', () => {
    const prev = makeSave(NOW, { economy: { relocationCount: 2 } });
    const next = makeSave(NOW, { economy: { relocationCount: 2 } });

    const events = withProgress(prev, next, [], NOW).events;
    expect(events.filter((event) => event.type === 'achievementReady')).toEqual([]);
  });

  it('does not emit achievementReady for claimed achievements', () => {
    const prev = makeSave(NOW, { economy: { relocationCount: 1 } });
    const next = makeSave(NOW, {
      economy: { relocationCount: 2 },
      achievements: { claimedIds: ['mg-reach-neon-heights'] },
    });

    const events = withProgress(prev, next, [], NOW).events;
    expect(events.some((event) => event.type === 'achievementReady')).toBe(false);
  });
});
