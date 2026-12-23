/**
 * Preview RP ledger helpers.
 *
 * Pure functions: no clock, DOM, storage or React. Callers pass `at`/`now`.
 */

import { localMonthKey } from './calendar';
import type { RpEntry, RpEntryType, SaveV1 } from './types';

export interface RpEntryCounts {
  ads: number;
  engagement: number;
  achievements: number;
}

export interface RpAppendInput {
  type: RpEntryType;
  amount: number;
  source: string;
  at: number;
}

export interface CountedRp {
  adRp: number;
  rawEngagementRp: number;
  countedEngagementRp: number;
  countedTotalRp: number;
}

/** Total Preview RP across the ledger. */
export function rpBalance(save: SaveV1): number {
  return save.rp.entries.reduce((sum, entry) => sum + entry.amount, 0);
}

/** Ledger entry counts per RP type. */
export function rpEntryCount(save: SaveV1): RpEntryCounts {
  const counts: RpEntryCounts = { ads: 0, engagement: 0, achievements: 0 };
  for (const entry of save.rp.entries) {
    if (entry.type === 'ad') counts.ads += 1;
    else if (entry.type === 'engagement') counts.engagement += 1;
    else counts.achievements += 1;
  }
  return counts;
}

/**
 * Append one ledger entry with the next id. Returns a new save; the input is
 * never mutated. Throws RangeError for a non-positive-integer amount or a
 * blank source.
 */
export function appendRp(save: SaveV1, entry: RpAppendInput): SaveV1 {
  if (!Number.isInteger(entry.amount) || entry.amount <= 0) {
    throw new RangeError(`RP amount must be a positive integer, got ${String(entry.amount)}`);
  }
  if (typeof entry.source !== 'string' || entry.source.trim().length === 0) {
    throw new RangeError('RP source must be a non-empty string');
  }

  const appended: RpEntry = {
    id: save.rp.nextEntryId,
    at: entry.at,
    type: entry.type,
    amount: entry.amount,
    source: entry.source,
  };

  return {
    ...save,
    rp: {
      nextEntryId: save.rp.nextEntryId + 1,
      entries: [...save.rp.entries, appended],
    },
  };
}

/**
 * Settlement-guard math for one month: ads are fully counted, non-ad-backed
 * RP (engagement + achievement) is capped at 30% of the counted total.
 */
export function countedRp(
  ledger: readonly RpEntry[],
  monthKey: string,
  monthKeyOf: (at: number) => string = localMonthKey,
): CountedRp {
  let adRp = 0;
  let rawEngagementRp = 0;

  for (const entry of ledger) {
    if (monthKeyOf(entry.at) !== monthKey) continue;
    if (entry.type === 'ad') adRp += entry.amount;
    else rawEngagementRp += entry.amount;
  }

  const maxEngagement = (adRp * 0.3) / 0.7;
  const countedEngagementRp = Math.min(rawEngagementRp, Math.floor(maxEngagement));

  return {
    adRp,
    rawEngagementRp,
    countedEngagementRp,
    countedTotalRp: adRp + countedEngagementRp,
  };
}
