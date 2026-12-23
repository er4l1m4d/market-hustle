import { describe, expect, it } from 'vitest';
import { appendRp, countedRp, rpBalance, rpEntryCount } from '../rp';
import type { RpEntry } from '../types';
import { makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();

const ledger: readonly RpEntry[] = [
  { id: 1, at: new Date(2027, 0, 2).getTime(), type: 'ad', amount: 10, source: 'ad:t1' },
  {
    id: 2,
    at: new Date(2027, 0, 3).getTime(),
    type: 'engagement',
    amount: 4,
    source: 'daily-goal:2027-01-03:taps',
  },
  {
    id: 3,
    at: new Date(2027, 0, 4).getTime(),
    type: 'achievement',
    amount: 20,
    source: 'achievement:mg-first-lv25',
  },
  {
    id: 4,
    at: new Date(2027, 1, 1).getTime(),
    type: 'achievement',
    amount: 100,
    source: 'achievement:mg-reach-frostmere',
  },
];

describe('rpBalance', () => {
  it('sums every ledger entry', () => {
    const save = makeSave(NOW, { rp: { nextEntryId: 5, entries: [...ledger] } });
    expect(rpBalance(save)).toBe(134);
  });

  it('is zero for a fresh ledger', () => {
    expect(rpBalance(makeSave(NOW))).toBe(0);
  });
});

describe('rpEntryCount', () => {
  it('counts entries by type', () => {
    const save = makeSave(NOW, { rp: { nextEntryId: 5, entries: [...ledger] } });
    expect(rpEntryCount(save)).toEqual({ ads: 1, engagement: 1, achievements: 2 });
  });

  it('is all zeroes for a fresh ledger', () => {
    expect(rpEntryCount(makeSave(NOW))).toEqual({ ads: 0, engagement: 0, achievements: 0 });
  });
});

describe('appendRp', () => {
  it('appends with the next id and advances the counter without mutating the input', () => {
    const save = makeSave(NOW);
    const once = appendRp(save, { type: 'ad', amount: 10, source: 'ad:t1', at: NOW });

    expect(once.rp.entries).toEqual([
      { id: 1, at: NOW, type: 'ad', amount: 10, source: 'ad:t1' },
    ]);
    expect(once.rp.nextEntryId).toBe(2);
    expect(save.rp.entries).toEqual([]);
    expect(save.rp.nextEntryId).toBe(1);

    const twice = appendRp(once, {
      type: 'engagement',
      amount: 25,
      source: 'staff-set:street-crew',
      at: NOW,
    });
    expect(twice.rp.entries.map((entry) => entry.id)).toEqual([1, 2]);
    expect(twice.rp.nextEntryId).toBe(3);
    expect(twice.rp.entries[1]?.source).toBe('staff-set:street-crew');
    expect(twice.rp.entries[1]?.type).toBe('engagement');
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects a non-positive-integer amount: %s',
    (amount) => {
      expect(() =>
        appendRp(makeSave(NOW), { type: 'ad', amount, source: 'ad:t1', at: NOW }),
      ).toThrow(RangeError);
    },
  );

  it('rejects a blank source', () => {
    expect(() =>
      appendRp(makeSave(NOW), { type: 'ad', amount: 10, source: '   ', at: NOW }),
    ).toThrow(RangeError);
  });
});

describe('countedRp', () => {
  it('counts one month with the 30% engagement guard', () => {
    expect(countedRp(ledger, '2027-01')).toEqual({
      adRp: 10,
      rawEngagementRp: 24,
      countedEngagementRp: 4,
      countedTotalRp: 14,
    });
  });

  it('returns zeroes for an empty ledger', () => {
    expect(countedRp([], '2027-01')).toEqual({
      adRp: 0,
      rawEngagementRp: 0,
      countedEngagementRp: 0,
      countedTotalRp: 0,
    });
  });

  it('counts zero engagement RP when there are no ads', () => {
    const engagementOnly: readonly RpEntry[] = [
      { id: 1, at: new Date(2027, 0, 2).getTime(), type: 'engagement', amount: 50, source: 'daily-goal:x' },
      { id: 2, at: new Date(2027, 0, 3).getTime(), type: 'achievement', amount: 25, source: 'achievement:x' },
    ];
    expect(countedRp(engagementOnly, '2027-01')).toEqual({
      adRp: 0,
      rawEngagementRp: 75,
      countedEngagementRp: 0,
      countedTotalRp: 0,
    });
  });

  it('accepts an injected month key function', () => {
    const monthKeyOf = (at: number): string => (new Date(at).getMonth() === 0 ? 'JAN' : 'FEB');
    expect(countedRp(ledger, 'JAN', monthKeyOf)).toEqual({
      adRp: 10,
      rawEngagementRp: 24,
      countedEngagementRp: 4,
      countedTotalRp: 14,
    });
  });

  it('floors the counted engagement RP', () => {
    // adRp 7 => maxEngagement 3 => floor(3) = 3 (7 * 0.3 / 0.7 = 3).
    const entries: readonly RpEntry[] = [
      { id: 1, at: NOW, type: 'ad', amount: 7, source: 'ad:t1' },
      { id: 2, at: NOW, type: 'engagement', amount: 10, source: 'daily-goal:x' },
    ];
    expect(countedRp(entries, '2027-01').countedEngagementRp).toBe(3);

    // adRp 1 => 0.428... => floor 0.
    const tiny: readonly RpEntry[] = [
      { id: 1, at: NOW, type: 'ad', amount: 1, source: 'ad:t1' },
      { id: 2, at: NOW, type: 'engagement', amount: 10, source: 'daily-goal:x' },
    ];
    expect(countedRp(tiny, '2027-01').countedEngagementRp).toBe(0);
  });
});
