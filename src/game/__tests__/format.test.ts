import { describe, expect, it } from 'vitest';
import { formatCompact, formatDuration, formatFull } from '../format';

describe('formatCompact', () => {
  it('rounds values below 1000 to three significant digits', () => {
    expect(formatCompact(0)).toBe('0');
    expect(formatCompact(999)).toBe('999');
    expect(formatCompact(12.5)).toBe('12.5');
    expect(formatCompact(0.5)).toBe('0.5');
  });

  it('never renders float tails below 1000', () => {
    expect(formatCompact(53.50250105473703)).toBe('53.5');
    expect(formatCompact(6.300000000000001)).toBe('6.3');
    expect(formatCompact(2.1025)).toBe('2.1');
    expect(formatCompact(0.000123456)).toBe('0.000123');
    expect(formatCompact(999.4)).toBe('999');
    expect(formatCompact(-53.50250105473703)).toBe('-53.5');
  });

  it('promotes 999.5..999.99 values that round to 1000 into the K suffix', () => {
    expect(formatCompact(999.6)).toBe('1K');
    expect(formatCompact(-999.6)).toBe('-1K');
    expect(formatCompact(1000)).toBe('1K');
  });

  it('abbreviates with three significant digits', () => {
    expect(formatCompact(1234)).toBe('1.23K');
    expect(formatCompact(4_560_000)).toBe('4.56M');
    expect(formatCompact(7_890_000_000)).toBe('7.89B');
  });

  it('rounds across a suffix boundary', () => {
    expect(formatCompact(999_999)).toBe('1M');
  });

  it('walks the whole suffix ladder', () => {
    expect(formatCompact(1_000)).toBe('1K');
    expect(formatCompact(1e12)).toBe('1T');
    expect(formatCompact(1e15)).toBe('1Qa');
    expect(formatCompact(1e18)).toBe('1Qi');
    expect(formatCompact(1e21)).toBe('1Sx');
    expect(formatCompact(1e24)).toBe('1Sp');
    expect(formatCompact(1e27)).toBe('1Oc');
    expect(formatCompact(1e30)).toBe('1No');
    expect(formatCompact(1e32)).toBe('100No');
  });

  it('falls back to normalized scientific notation past Dc', () => {
    expect(formatCompact(1.23e36)).toMatch(/^1\.23e\+36$/);
    expect(formatCompact(1e36)).toBe('1e+36');
  });

  it('preserves the sign of negative values', () => {
    expect(formatCompact(-1234)).toBe('-1.23K');
    expect(formatCompact(-999)).toBe('-999');
  });

  it('returns 0 for non-finite input', () => {
    expect(formatCompact(Number.NaN)).toBe('0');
    expect(formatCompact(Number.POSITIVE_INFINITY)).toBe('0');
    expect(formatCompact(Number.NEGATIVE_INFINITY)).toBe('0');
  });
});

describe('formatFull', () => {
  it('prints the full comma-grouped value', () => {
    expect(formatFull(3_125_000_000)).toBe('3,125,000,000');
  });

  it('keeps at most two fraction digits', () => {
    expect(formatFull(1234.567)).toBe('1,234.57');
    expect(formatFull(0.5)).toBe('0.5');
  });
});

describe('formatDuration', () => {
  it('formats zero and sub-minute spans', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(59_000)).toBe('59s');
    expect(formatDuration(1000)).toBe('1s');
  });

  it('formats minutes and seconds', () => {
    expect(formatDuration(90_000)).toBe('1m 30s');
  });

  it('formats hours, dropping empty components', () => {
    expect(formatDuration(3_600_000)).toBe('1h');
    expect(formatDuration(3 * 3_600_000)).toBe('3h');
    expect(formatDuration(3_723_000)).toBe('1h 2m 3s');
  });

  it('clamps negative or non-finite spans to zero', () => {
    expect(formatDuration(-5000)).toBe('0s');
    expect(formatDuration(Number.NaN)).toBe('0s');
  });
});
