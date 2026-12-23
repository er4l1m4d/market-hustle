import { describe, expect, it } from 'vitest';
import {
  compareDateKeys,
  dateKeyDayNumber,
  dayGap,
  isValidDateKey,
  localDateKey,
  localMonthKey,
} from '../calendar';

describe('local date keys', () => {
  it('uses local calendar components', () => {
    expect(localDateKey(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05');
    expect(localMonthKey(new Date(2027, 0, 5, 23, 30))).toBe('2027-01');
  });

  it('accepts epoch milliseconds', () => {
    const at = new Date(2027, 0, 5, 12, 0, 0).getTime();
    expect(localDateKey(at)).toBe('2027-01-05');
    expect(localMonthKey(at)).toBe('2027-01');
  });

  it('pads single-digit components', () => {
    expect(localDateKey(new Date(2027, 8, 9, 1, 2, 3))).toBe('2027-09-09');
    expect(localMonthKey(new Date(2027, 8, 9))).toBe('2027-09');
  });
});

describe('isValidDateKey', () => {
  it('accepts real calendar dates', () => {
    expect(isValidDateKey('2027-01-05')).toBe(true);
    expect(isValidDateKey('2028-02-29')).toBe(true);
  });

  it('rejects impossible or malformed dates', () => {
    expect(isValidDateKey('2027-02-30')).toBe(false);
    expect(isValidDateKey('2027-02-29')).toBe(false);
    expect(isValidDateKey('2027-13-01')).toBe(false);
    expect(isValidDateKey('2027-00-10')).toBe(false);
    expect(isValidDateKey('2027-01-00')).toBe(false);
    expect(isValidDateKey('2027-1-5')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
    expect(isValidDateKey('not-a-date')).toBe(false);
    expect(isValidDateKey('2027-01-05T00:00:00Z')).toBe(false);
  });
});

describe('calendar-day arithmetic', () => {
  it('counts calendar days across DST boundaries', () => {
    expect(dayGap('2027-03-28', '2027-03-29')).toBe(1);
    expect(dayGap('2027-03-28', '2027-04-02')).toBe(5);
    expect(dayGap('2027-04-02', '2027-03-28')).toBe(-5);
    expect(dayGap('2027-01-05', '2027-01-05')).toBe(0);
  });

  it('converts keys to day numbers', () => {
    expect(dateKeyDayNumber('1970-01-01')).toBe(0);
    expect(dateKeyDayNumber('1970-01-02')).toBe(1);
  });

  it('compares keys lexicographically', () => {
    expect(compareDateKeys('2027-01-05', '2027-01-06')).toBe(-1);
    expect(compareDateKeys('2027-02-01', '2027-01-31')).toBe(1);
    expect(compareDateKeys('2027-01-05', '2027-01-05')).toBe(0);
  });
});
