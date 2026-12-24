/**
 * Number and duration formatting for the HUD and cards.
 *
 * Pure functions only: no locale-dependent game state, clock or DOM.
 */

const COMPACT_SUFFIXES = [
  '',
  'K',
  'M',
  'B',
  'T',
  'Qa',
  'Qi',
  'Sx',
  'Sp',
  'Oc',
  'No',
  'Dc',
] as const;

const LAST_SUFFIX_INDEX = COMPACT_SUFFIXES.length - 1;

/** Trim trailing zeros from a decimal string such as "1.230" or "1.00". */
function trimTrailingZeros(value: string): string {
  if (!value.includes('.')) return value;
  return value.replace(/\.?0+$/, '');
}

/** Normalized scientific notation, e.g. 1.23e+36 or 1e+36. */
function formatScientific(value: number): string {
  const [mantissa = '', exponent = ''] = value.toExponential(2).split('e');
  return `${trimTrailingZeros(mantissa)}e${exponent}`;
}

/**
 * Compact number with three significant digits and a K/M/B/... suffix.
 * Falls back to normalized scientific notation past Dc.
 */
export function formatCompact(n: number): string {
  if (!Number.isFinite(n)) return '0';

  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);

  if (abs < 1000) {
    // Round to three significant digits like the suffixed path below, so
    // float tails (e.g. 53.50250105473703) never reach the UI. Values in
    // [999.5, 1000) round to 1000: fall through so they render as '1K',
    // matching exactly 1000 instead of a bare '1000'.
    const rounded = Number(abs.toPrecision(3));
    if (rounded < 1000) {
      return sign + trimTrailingZeros(rounded.toString());
    }
  }

  let index = Math.min(Math.floor(Math.log10(abs) / 3), LAST_SUFFIX_INDEX);
  let rounded = Number((abs / 1000 ** index).toPrecision(3));

  if (rounded >= 1000 && index < LAST_SUFFIX_INDEX) {
    index += 1;
    rounded = rounded / 1000;
  }

  if (index > LAST_SUFFIX_INDEX - 1) {
    // Past Dc: normalized scientific notation (e.g. 1.23e+36).
    return `${sign}${formatScientific(abs)}`;
  }

  return `${sign}${trimTrailingZeros(rounded.toString())}${COMPACT_SUFFIXES[index] ?? ''}`;
}

const FULL_FORMATTER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

/** Full comma-grouped value for aria labels and tooltips. */
export function formatFull(n: number): string {
  return FULL_FORMATTER.format(n);
}

/** Human-readable h/m/s span, e.g. "1h 2m 3s" or "0s". */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0s';

  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${String(hours)}h`);
  if (minutes > 0) parts.push(`${String(minutes)}m`);
  if (seconds > 0) parts.push(`${String(seconds)}s`);

  return parts.length > 0 ? parts.join(' ') : '0s';
}
