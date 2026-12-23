import { describe, expect, it } from 'vitest';
import {
  nextStayThreshold,
  relocate,
  relocationPreview,
  relocationTarget,
  resolveCity,
  roman,
  stayBonusPct,
  staySteps,
} from '../relocation';
import { makeSave } from '../../test/fixtures';

const NOW = new Date(2027, 0, 15, 12, 0, 0).getTime();
const TARGET = 20_000_000_000;

function saveWithCityLifetime(cityLifetimeCoins: number, relocationCount = 0) {
  return makeSave(NOW, { economy: { cityLifetimeCoins, relocationCount } });
}

function readySave(cityLifetimeCoins = TARGET, relocationCount = 0) {
  return makeSave(NOW, {
    economy: {
      coins: 5_000,
      levels: [5, 4, 3, 2, 1, 0],
      relocationCount,
      cityLifetimeCoins,
      permanentBonusPct: 15,
      lifetimeCoinsEarned: 123_456,
      counters: { taps: 7, levelsBought: 9, adsWatched: 2, offlineHauls: 1 },
      bestLevelByTier: [5, 4, 3, 2, 1, 0],
    },
    staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
    rp: {
      nextEntryId: 3,
      entries: [
        { id: 1, at: NOW - 1000, type: 'ad', amount: 10, source: 'ad' },
        { id: 2, at: NOW - 500, type: 'engagement', amount: 5, source: 'daily-goal:x:taps' },
      ],
    },
    daily: {
      counters: { taps: 3, levelsBought: 2, coinsEarned: 100, adsWatched: 1, offlineHauls: 1 },
      claimedTemplateIds: ['taps'],
    },
    streak: { lastClaimDate: '2027-01-15', cycleDay: 3 },
    sprint: { stage: 2, wins: 1, roundsPlayed: 1, bestScore: 50, winningDays: ['2027-01-14'] },
    settings: { sfx: false, music: true, reduceMotion: true },
    achievements: { claimedIds: ['sprint-first-win'] },
  });
}

describe('roman', () => {
  it.each([
    [1, 'I'],
    [2, 'II'],
    [3, 'III'],
    [4, 'IV'],
    [5, 'V'],
    [8, 'VIII'],
    [9, 'IX'],
    [14, 'XIV'],
    [40, 'XL'],
    [49, 'XLIX'],
    [90, 'XC'],
    [400, 'CD'],
    [1990, 'MCMXC'],
  ])('converts %i to %s', (value, expected) => {
    expect(roman(value)).toBe(expected);
  });
});

describe('resolveCity', () => {
  it('maps the first six relocations to the six cities', () => {
    expect(resolveCity(0)).toEqual({ cityIndex: 0, name: 'Brightport', atlasKey: 'brightport' });
    expect(resolveCity(1)).toEqual({ cityIndex: 1, name: 'Amberfield', atlasKey: 'amberfield' });
    expect(resolveCity(2)).toEqual({ cityIndex: 2, name: 'Neon Heights', atlasKey: 'neon_heights' });
    expect(resolveCity(3)).toEqual({ cityIndex: 3, name: 'Pinevale', atlasKey: 'pinevale' });
    expect(resolveCity(4)).toEqual({ cityIndex: 4, name: 'Duskhaven', atlasKey: 'duskhaven' });
    expect(resolveCity(5)).toEqual({ cityIndex: 5, name: 'Frostmere', atlasKey: 'frostmere' });
  });

  it('repeats Frostmere with roman numerals through Frostmere IV', () => {
    expect(resolveCity(6)).toEqual({ cityIndex: 5, name: 'Frostmere II', atlasKey: 'frostmere' });
    expect(resolveCity(7)).toEqual({ cityIndex: 5, name: 'Frostmere III', atlasKey: 'frostmere' });
    expect(resolveCity(8)).toEqual({ cityIndex: 5, name: 'Frostmere IV', atlasKey: 'frostmere' });
  });

  it('clamps invalid counts to the first city', () => {
    expect(resolveCity(-3)).toEqual({ cityIndex: 0, name: 'Brightport', atlasKey: 'brightport' });
    expect(resolveCity(Number.NaN)).toEqual({
      cityIndex: 0,
      name: 'Brightport',
      atlasKey: 'brightport',
    });
  });
});

describe('relocationTarget', () => {
  it('doubles with every relocation', () => {
    expect(relocationTarget(makeSave(NOW))).toBe(TARGET);
    expect(relocationTarget(saveWithCityLifetime(0, 1))).toBe(2 * TARGET);
    expect(relocationTarget(saveWithCityLifetime(0, 3))).toBe(8 * TARGET);
  });
});

describe('stay bonus', () => {
  it('clamps below target to zero, even at 0.99x', () => {
    expect(staySteps(saveWithCityLifetime(0))).toBe(0);
    expect(stayBonusPct(saveWithCityLifetime(0.99 * TARGET))).toBe(0);
    expect(stayBonusPct(saveWithCityLifetime(-5))).toBe(0);
    expect(stayBonusPct(saveWithCityLifetime(Number.NaN))).toBe(0);
  });

  it('pays +30% per doubling from 2x, capped at +90%', () => {
    expect(stayBonusPct(saveWithCityLifetime(TARGET))).toBe(0);
    expect(stayBonusPct(saveWithCityLifetime(2 * TARGET))).toBe(30);
    expect(stayBonusPct(saveWithCityLifetime(4 * TARGET))).toBe(60);
    expect(stayBonusPct(saveWithCityLifetime(8 * TARGET))).toBe(90);
    expect(stayBonusPct(saveWithCityLifetime(16 * TARGET))).toBe(90);
    expect(staySteps(saveWithCityLifetime(16 * TARGET))).toBe(3);
  });

  it('scales with the per-relocation target', () => {
    const save = saveWithCityLifetime(4 * 2 * TARGET, 1);
    expect(stayBonusPct(save)).toBe(60);
  });
});

describe('nextStayThreshold', () => {
  it('announces the next doubling and its bonus', () => {
    expect(nextStayThreshold(saveWithCityLifetime(TARGET))).toEqual({
      coins: 2 * TARGET,
      bonusPct: 30,
    });
    expect(nextStayThreshold(saveWithCityLifetime(2 * TARGET))).toEqual({
      coins: 4 * TARGET,
      bonusPct: 60,
    });
    expect(nextStayThreshold(saveWithCityLifetime(4 * TARGET))).toEqual({
      coins: 8 * TARGET,
      bonusPct: 90,
    });
  });

  it('is null once the stay bonus is capped', () => {
    expect(nextStayThreshold(saveWithCityLifetime(8 * TARGET))).toBeNull();
    expect(nextStayThreshold(saveWithCityLifetime(16 * TARGET))).toBeNull();
  });
});

describe('relocationPreview', () => {
  it('reports destination, ramp, stay and total bonus', () => {
    const save = saveWithCityLifetime(4 * 4 * TARGET, 2);
    const preview = relocationPreview(save);
    expect(preview).toEqual({
      canRelocate: true,
      targetCoins: 4 * TARGET,
      destination: { name: 'Pinevale', atlasKey: 'pinevale' },
      baseRampPct: 35,
      stayBonusPct: 60,
      totalBonusPct: 95,
      nextThresholdCoins: 32 * TARGET,
      nextThresholdPct: 90,
    });
  });

  it('uses the 25..50 base ramp for relocations 1..7', () => {
    const ramps = [0, 1, 2, 3, 4, 5, 6].map(
      (count) => relocationPreview(saveWithCityLifetime(0, count)).baseRampPct,
    );
    expect(ramps).toEqual([25, 30, 35, 40, 45, 50, 50]);
  });

  it('is not ready below the target, and has a null next threshold when capped', () => {
    expect(relocationPreview(saveWithCityLifetime(0.99 * TARGET)).canRelocate).toBe(false);
    expect(relocationPreview(saveWithCityLifetime(TARGET)).canRelocate).toBe(true);
    expect(relocationPreview(saveWithCityLifetime(8 * TARGET)).nextThresholdCoins).toBeNull();
    expect(relocationPreview(saveWithCityLifetime(8 * TARGET)).nextThresholdPct).toBeNull();
  });
});

describe('relocate', () => {
  it('rejects when the target is not reached, even with a huge wallet', () => {
    const save = makeSave(NOW, {
      economy: { coins: 1e12, cityLifetimeCoins: TARGET - 1 },
    });
    const result = relocate(save, NOW);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('not-ready');
    expect(result.state).toBe(save);
    expect(result.events).toEqual([]);
  });

  it('gates on cityLifetimeCoins, not the wallet', () => {
    const save = readySave();
    expect(save.economy.coins).toBe(5_000);
    expect(relocate(save, NOW).ok).toBe(true);
  });

  it('awards base + stay, resets city progress, and keeps records', () => {
    const save = readySave();
    const result = relocate(save, NOW);

    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
    expect(result.state.economy.relocationCount).toBe(1);
    expect(result.state.economy.coins).toBe(0);
    expect(result.state.economy.cityLifetimeCoins).toBe(0);
    expect(result.state.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
    expect(result.state.economy.permanentBonusPct).toBe(15 + 25);

    // Kept: lifetime records, best levels, counters, staff, RP, daily, streak,
    // Sprint, settings and claimed achievements.
    expect(result.state.economy.lifetimeCoinsEarned).toBe(123_456);
    expect(result.state.economy.bestLevelByTier).toEqual([5, 4, 3, 2, 1, 0]);
    expect(result.state.economy.counters).toEqual(save.economy.counters);
    expect(result.state.staff.unlockedIds).toEqual(['cashier', 'packer', 'mechanic']);
    expect(result.state.staff.claimedSetIds).toEqual([]);
    expect(result.state.rp).toEqual(save.rp);
    expect(result.state.daily).toEqual(save.daily);
    expect(result.state.streak).toEqual(save.streak);
    expect(result.state.sprint).toEqual(save.sprint);
    expect(result.state.settings).toEqual(save.settings);
    expect(result.state.achievements).toEqual(save.achievements);

    expect(result.events).toEqual([
      { type: 'relocation', toCity: 'Amberfield', bonusPct: 25, relocationCount: 1 },
      { type: 'staffUnlocked', staffId: 'packer' },
      { type: 'staffUnlocked', staffId: 'mechanic' },
      { type: 'achievementReady', achievementId: 'mg-first-relocation' },
    ]);
  });

  it('adds the stay bonus at 4x target', () => {
    const result = relocate(readySave(4 * TARGET), NOW);
    expect(result.ok).toBe(true);
    expect(result.state.economy.permanentBonusPct).toBe(15 + 25 + 60);
    expect(result.events[0]).toEqual({
      type: 'relocation',
      toCity: 'Amberfield',
      bonusPct: 85,
      relocationCount: 1,
    });
  });

  it('works again after relocating, with the next ramp step', () => {
    const first = relocate(readySave(), NOW);
    const second = relocate(
      {
        ...first.state,
        economy: {
          ...first.state.economy,
          cityLifetimeCoins: relocationTarget(first.state),
        },
      },
      NOW,
    );

    expect(second.ok).toBe(true);
    expect(second.state.economy.relocationCount).toBe(2);
    expect(second.state.economy.permanentBonusPct).toBe(15 + 25 + 30);
    expect(second.events[0]).toEqual({
      type: 'relocation',
      toCity: 'Neon Heights',
      bonusPct: 30,
      relocationCount: 2,
    });
    expect(second.events).toContainEqual({
      type: 'achievementReady',
      achievementId: 'mg-reach-neon-heights',
    });
  });

  it('repeats Frostmere under the same rules', () => {
    const save = readySave(relocationTarget(saveWithCityLifetime(0, 5)), 5);
    const result = relocate(save, NOW);
    expect(result.ok).toBe(true);
    expect(result.state.economy.relocationCount).toBe(6);
    expect(result.events[0]).toEqual({
      type: 'relocation',
      toCity: 'Frostmere II',
      bonusPct: 50,
      relocationCount: 6,
    });
  });
});
