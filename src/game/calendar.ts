/**
 * Local-calendar helpers.
 *
 * Calendar logic uses local date keys ("YYYY-MM-DD") and calendar-day
 * numbers, never 24-hour arithmetic, so DST transitions cannot shift a day.
 */

const MS_PER_DAY = 86_400_000;

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

function toDate(now: Date | number): Date {
  return typeof now === 'number' ? new Date(now) : now;
}

/** Local calendar date key, e.g. "2027-01-05". */
export function localDateKey(now: Date | number): string {
  const date = toDate(now);
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local calendar month key, e.g. "2027-01". */
export function localMonthKey(now: Date | number): string {
  const date = toDate(now);
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}`;
}

/** True only for a well-formed key naming a real calendar date. */
export function isValidDateKey(s: string): boolean {
  const match = DATE_KEY_PATTERN.exec(s);
  if (!match) return false;

  const year = Number(match[1] ?? '');
  const month = Number(match[2] ?? '');
  const day = Number(match[3] ?? '');

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  // Local-components round trip rejects impossible dates such as Feb 30.
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}

/** Calendar-day number for a date key (UTC parse, so gaps ignore DST). */
export function dateKeyDayNumber(key: string): number {
  const match = DATE_KEY_PATTERN.exec(key);
  if (!match) return Number.NaN;

  const year = Number(match[1] ?? '');
  const month = Number(match[2] ?? '');
  const day = Number(match[3] ?? '');

  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/** Whole calendar days from `fromKey` to `toKey` (negative when earlier). */
export function dayGap(fromKey: string, toKey: string): number {
  return dateKeyDayNumber(toKey) - dateKeyDayNumber(fromKey);
}

/** Lexicographic comparison of date keys: -1, 0 or 1. */
export function compareDateKeys(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
