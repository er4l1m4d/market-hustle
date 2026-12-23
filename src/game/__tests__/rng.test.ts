import { describe, expect, it } from 'vitest';
import { dailySeed, hashString, mulberry32, shuffle } from '../rng';

describe('hashString', () => {
  it('is deterministic and unsigned 32-bit', () => {
    expect(hashString('2027-01-05')).toBe(hashString('2027-01-05'));
    expect(hashString('2027-01-05')).not.toBe(hashString('2027-01-06'));

    const hash = hashString('market hustle');
    expect(Number.isInteger(hash)).toBe(true);
    expect(hash).toBeGreaterThanOrEqual(0);
    expect(hash).toBeLessThan(2 ** 32);
  });
});

describe('mulberry32', () => {
  it('produces a deterministic sequence in [0, 1)', () => {
    const first = mulberry32(123);
    const second = mulberry32(123);
    const sequence = [first(), first(), first()];
    expect(sequence).toEqual([second(), second(), second()]);
    for (const value of sequence) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(sequence[0]).not.toBe(sequence[1]);
  });

  it('differs for different seeds', () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe('dailySeed', () => {
  it('is stable for the same seed and day', () => {
    expect(dailySeed(42, '2027-01-05')).toBe(dailySeed(42, '2027-01-05'));
  });

  it('changes with the day or the seed', () => {
    expect(dailySeed(42, '2027-01-05')).not.toBe(dailySeed(42, '2027-01-06'));
    expect(dailySeed(42, '2027-01-05')).not.toBe(dailySeed(43, '2027-01-05'));
  });
});

describe('shuffle', () => {
  it('returns a permutation without mutating the input', () => {
    const input = [1, 2, 3, 4, 5] as const;
    const output = shuffle(input, mulberry32(7));
    expect(output).toHaveLength(5);
    expect([...output].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  it('is deterministic for the same rng seed', () => {
    expect(shuffle(['a', 'b', 'c', 'd'], mulberry32(99))).toEqual(
      shuffle(['a', 'b', 'c', 'd'], mulberry32(99)),
    );
  });

  it('handles empty and single-element inputs', () => {
    expect(shuffle([], mulberry32(1))).toEqual([]);
    expect(shuffle(['x'], mulberry32(1))).toEqual(['x']);
  });
});
