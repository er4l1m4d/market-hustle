/**
 * City progression: relocation targets, the per-city ramp bonus, the
 * stay/overshoot bonus and the relocation transition itself.
 *
 * Pure functions only: no clock, DOM or React. Callers pass `now`.
 */

import { CITY_DEFS, CONSTANTS } from './config';
import { withProgress } from './progress';
import type { CityId, GameEvent, SaveV1 } from './types';

export interface ResolvedCity {
  cityIndex: number;
  name: string;
  atlasKey: CityId;
}

export interface StayThreshold {
  coins: number;
  bonusPct: number;
}

export interface RelocationPreview {
  canRelocate: boolean;
  targetCoins: number;
  destination: { name: string; atlasKey: CityId };
  baseRampPct: number;
  stayBonusPct: number;
  totalBonusPct: number;
  nextThresholdCoins: number | null;
  nextThresholdPct: number | null;
}

export interface RelocateResult {
  state: SaveV1;
  ok: boolean;
  reason?: 'not-ready';
  events: GameEvent[];
}

const ROMAN_VALUES: readonly (readonly [number, string])[] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** Roman numeral for a positive integer, repeating larger glyphs (e.g. 4000 → MMMM). */
export function roman(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  let value = Math.floor(n);
  let out = '';
  for (const [amount, glyph] of ROMAN_VALUES) {
    while (value >= amount) {
      out += glyph;
      value -= amount;
    }
  }
  return out;
}

const LAST_CITY_INDEX = CITY_DEFS.length - 1;

/** City at a relocation count: 0–5 map to the six cities, 6+ repeats Frostmere with roman numerals. */
export function resolveCity(relocationCount: number): ResolvedCity {
  const count = Number.isFinite(relocationCount) ? Math.max(0, Math.floor(relocationCount)) : 0;
  const cityIndex = Math.min(count, LAST_CITY_INDEX);
  const def = CITY_DEFS[cityIndex];
  if (!def) throw new RangeError('CITY_DEFS is empty');

  const name =
    count <= LAST_CITY_INDEX
      ? def.name
      : `${def.name} ${roman(count - LAST_CITY_INDEX + 1)}`;

  return { cityIndex, name, atlasKey: def.atlasKey };
}

/** Coins that must be earned in the current city before relocating: 20e9 × 2^relocationCount. */
export function relocationTarget(save: SaveV1): number {
  return CONSTANTS.RELOCATION_TARGET_BASE * 2 ** Math.max(0, save.economy.relocationCount);
}

/** Whole doublings past the target, clamped to 0 below it and to STAY_MAX_STEPS above it. */
export function staySteps(save: SaveV1): number {
  const target = relocationTarget(save);
  const coins = save.economy.cityLifetimeCoins;

  if (!Number.isFinite(target) || target <= 0) return 0;
  if (!Number.isFinite(coins) || coins < target) return 0;

  const steps = Math.floor(Math.log2(coins / target));
  if (!Number.isFinite(steps) || steps <= 0) return 0;
  return Math.min(CONSTANTS.STAY_MAX_STEPS, steps);
}

/** Extra percentage points for waiting past the target: +30% per doubling, up to +90%. */
export function stayBonusPct(save: SaveV1): number {
  return CONSTANTS.STAY_STEP_PCT * staySteps(save);
}

/** Next stay-bonus doubling, or null once the stay bonus is capped. */
export function nextStayThreshold(save: SaveV1): StayThreshold | null {
  const steps = staySteps(save);
  if (steps >= CONSTANTS.STAY_MAX_STEPS) return null;
  return {
    coins: relocationTarget(save) * 2 ** (steps + 1),
    bonusPct: CONSTANTS.STAY_STEP_PCT * (steps + 1),
  };
}

/** Per-city ramp: +25% on the first relocation, +5% each later one, capped at +50%. */
function baseRampPct(save: SaveV1): number {
  const count = Math.max(0, save.economy.relocationCount);
  return Math.min(
    CONSTANTS.RELOCATION_MAX_BONUS_PCT,
    CONSTANTS.RELOCATION_BASE_RAMP_PCT + CONSTANTS.RELOCATION_RAMP_STEP_PCT * count,
  );
}

/** Everything the relocation confirmation modal needs. */
export function relocationPreview(save: SaveV1): RelocationPreview {
  const targetCoins = relocationTarget(save);
  const destination = resolveCity(save.economy.relocationCount + 1);
  const base = baseRampPct(save);
  const stay = stayBonusPct(save);
  const next = nextStayThreshold(save);

  return {
    canRelocate:
      Number.isFinite(targetCoins) && save.economy.cityLifetimeCoins >= targetCoins,
    targetCoins,
    destination: { name: destination.name, atlasKey: destination.atlasKey },
    baseRampPct: base,
    stayBonusPct: stay,
    totalBonusPct: base + stay,
    nextThresholdCoins: next ? next.coins : null,
    nextThresholdPct: next ? next.bonusPct : null,
  };
}

/**
 * Move to the next city once cityLifetimeCoins reaches the target. Awards the
 * base ramp plus the stay bonus to permanentBonusPct, then resets the wallet,
 * city lifetime and business levels while keeping every record and claim.
 */
export function relocate(save: SaveV1, now: number): RelocateResult {
  const target = relocationTarget(save);
  const ready = Number.isFinite(target) && save.economy.cityLifetimeCoins >= target;
  if (!ready) {
    return { state: save, ok: false, reason: 'not-ready', events: [] };
  }

  const relocationCount = save.economy.relocationCount + 1;
  const destination = resolveCity(relocationCount);
  const awarded = baseRampPct(save) + stayBonusPct(save);

  const next: SaveV1 = {
    ...save,
    economy: {
      ...save.economy,
      coins: 0,
      levels: save.economy.levels.map(() => 0),
      deals: save.economy.deals.map(() => 0),
      relocationCount,
      cityLifetimeCoins: 0,
      permanentBonusPct: save.economy.permanentBonusPct + awarded,
    },
  };

  const events: GameEvent[] = [
    { type: 'relocation', toCity: destination.name, bonusPct: awarded, relocationCount },
  ];
  const progressed = withProgress(save, next, events, now);
  return { state: progressed.state, ok: true, events: progressed.events };
}
