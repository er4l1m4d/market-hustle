import { describe, expect, it } from 'vitest';
import { localDateKey } from '../calendar';
import { DEFAULT_AVATAR, normalizeAvatar } from '../avatar';
import { rollDailyGoals } from '../daily';
import {
  DEFAULT_REDUCED_MOTION,
  SAVE_VERSION,
  createFreshSave,
  newGameSave,
  normalizeSave,
  parseSave,
  serializeSave,
} from '../save';
import type { DailyGoal, DailyTemplateId, SaveV1 } from '../types';
import {
  SEASON_DURATION_MS,
  SEASON_HISTORY_LIMIT,
  createSeasonState,
  seasonIndexForDay,
} from '../season';
import { makeSave } from '../../test/fixtures';

/** Noon local time avoids DST edges. */
function at(year: number, month: number, day: number, hour = 12): number {
  return new Date(year, month - 1, day, hour).getTime();
}

const NOW = at(2027, 1, 5);
const TODAY = localDateKey(NOW);

function goal(
  templateId: DailyTemplateId,
  overrides: Partial<DailyGoal> = {},
): DailyGoal {
  return { templateId, target: 10, difficulty: 'Easy', baseRp: 5, rp: 5, ...overrides };
}

const VALID_GOALS: DailyGoal[] = [goal('taps'), goal('earn_coins'), goal('watch_ads')];

const ZERO_DAILY_COUNTERS = {
  taps: 0,
  levelsBought: 0,
  coinsEarned: 0,
  adsWatched: 0,
  offlineHauls: 0,
  boostMs: 0,
  sprintRounds: 0,
  sprintWins: 0,
};

function expectRerolled(goals: unknown, bracketAtRoll: unknown = 0): void {
  const save = normalizeSave(
    { version: 1, meta: { seed: 7 }, daily: { dayKey: TODAY, bracketAtRoll, goals } },
    NOW,
  );
  if (!save) throw new Error('expected a normalized save');
  const expected = rollDailyGoals(save, TODAY);
  expect(save.daily.goals).toEqual(expected.goals);
  expect(save.daily.bracketAtRoll).toBe(expected.bracketAtRoll);
}

describe('createFreshSave', () => {
  const fresh = createFreshSave(NOW, { seed: 123, settings: { reduceMotion: true } });

  it('builds the exact fresh shape', () => {
    expect(SAVE_VERSION).toBe(1);
    expect(fresh.version).toBe(1);
    expect(fresh.meta).toEqual({ seed: 123, createdAt: NOW, lastSeenAt: NOW, lastSavedAt: NOW });
    expect(fresh.onboarding).toEqual({ completed: false, tipsSeen: [] });
    expect(fresh.avatar).toEqual(DEFAULT_AVATAR);
    expect(fresh.settings).toEqual({ sfx: true, music: true, reduceMotion: true });
    expect(fresh.economy).toEqual({
      coins: 0,
      levels: [0, 0, 0, 0, 0, 0],
      deals: [0, 0, 0, 0, 0, 0],
      relocationCount: 0,
      cityLifetimeCoins: 0,
      permanentBonusPct: 0,
      lifetimeCoinsEarned: 0,
      counters: { taps: 0, levelsBought: 0, adsWatched: 0, offlineHauls: 0 },
      bestLevelByTier: [0, 0, 0, 0, 0, 0],
    });
    expect(fresh.boost).toEqual({ remainingMs: 0, cooldownMs: 0 });
    expect(fresh.ads).toEqual({ dayKey: TODAY, watchedToday: 0 });
    expect(fresh.rp).toEqual({ nextEntryId: 1, entries: [] });
    expect(fresh.streak).toEqual({ lastClaimDate: null, cycleDay: 1 });
    expect(fresh.sprint).toEqual({
      stage: 1,
      wins: 0,
      roundsPlayed: 0,
      bestScore: 0,
      winningDays: [],
    });
    expect(fresh.staff).toEqual({ unlockedIds: [], claimedSetIds: [] });
    expect(fresh.achievements).toEqual({ claimedIds: [] });
    expect(fresh.story).toEqual({ readIds: [] });
    expect(fresh.season).toEqual(createSeasonState(seasonIndexForDay(NOW)));
    expect(fresh.daily.dayKey).toBe(TODAY);
    expect(fresh.daily.counters).toEqual(ZERO_DAILY_COUNTERS);
    expect(fresh.daily.claimedTemplateIds).toEqual([]);
  });

  it('defaults settings when none are supplied', () => {
    const defaults = createFreshSave(NOW, { seed: 1 });
    expect(defaults.settings).toEqual({
      sfx: true,
      music: true,
      reduceMotion: DEFAULT_REDUCED_MOTION,
    });
    expect(DEFAULT_REDUCED_MOTION).toBe(false);
  });

  it('rolls three distinct daily goals from the seed', () => {
    const reference = makeSave(NOW, { meta: { seed: 123 } });
    const rolled = rollDailyGoals(reference, TODAY);
    expect(fresh.daily.goals).toEqual(rolled.goals);
    expect(fresh.daily.bracketAtRoll).toBe(rolled.bracketAtRoll);
    expect(fresh.daily.goals).toHaveLength(3);
    expect(new Set(fresh.daily.goals.map((entry) => entry.templateId)).size).toBe(3);
  });
});

describe('story and season slices', () => {
  function legacySave(): { legacy: Record<string, unknown>; claimedTemplateId: string } {
    const fresh = createFreshSave(NOW, {
      seed: 42,
      settings: { sfx: false, music: false, reduceMotion: true },
    });
    const claimedTemplateId = fresh.daily.goals[0]?.templateId ?? 'taps';
    const legacy: Record<string, unknown> = { ...fresh };
    delete legacy.story;
    delete legacy.season;
    delete legacy.avatar;
    return {
      claimedTemplateId,
      legacy: {
        ...legacy,
        onboarding: { completed: true, tipsSeen: ['tap-hint'] },
        economy: {
          ...fresh.economy,
          coins: 1234,
          bestLevelByTier: [2, 1, 0, 0, 0, 0],
          relocationCount: 1,
          counters: { ...fresh.economy.counters, taps: 55 },
        },
        rp: {
          nextEntryId: 2,
          entries: [{ id: 1, at: NOW, type: 'ad', amount: 10, source: 'ad:1' }],
        },
        daily: { ...fresh.daily, claimedTemplateIds: [claimedTemplateId] },
        streak: { lastClaimDate: TODAY, cycleDay: 3 },
        staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
        achievements: { claimedIds: ['hustle-badge'] },
        sprint: { ...fresh.sprint, bestScore: 777 },
      },
    };
  }

  it('migrates a legacy save: preserves every existing field and adds defaults', () => {
    const { legacy, claimedTemplateId } = legacySave();
    const migrated = normalizeSave(legacy, NOW);
    expect(migrated).not.toBeNull();
    const save = migrated as SaveV1;

    expect(save.economy.coins).toBe(1234);
    expect(save.economy.bestLevelByTier).toEqual([2, 1, 0, 0, 0, 0]);
    expect(save.economy.relocationCount).toBe(1);
    expect(save.economy.counters.taps).toBe(55);
    expect(save.rp).toEqual({
      nextEntryId: 2,
      entries: [{ id: 1, at: NOW, type: 'ad', amount: 10, source: 'ad:1' }],
    });
    expect(save.daily.claimedTemplateIds).toEqual([claimedTemplateId]);
    expect(save.streak).toEqual({ lastClaimDate: TODAY, cycleDay: 3 });
    expect(save.staff.unlockedIds).toEqual(['cashier']);
    expect(save.achievements.claimedIds).toEqual(['hustle-badge']);
    expect(save.sprint.bestScore).toBe(777);
    expect(save.settings).toEqual({ sfx: false, music: false, reduceMotion: true });
    expect(save.onboarding).toEqual({ completed: true, tipsSeen: ['tap-hint'] });
    expect(save.avatar).toEqual(DEFAULT_AVATAR);

    expect(save.story).toEqual({ readIds: [] });
    expect(save.season).toEqual(createSeasonState(seasonIndexForDay(NOW)));

    const raw = JSON.stringify(legacy);
    const parsed = parseSave(raw, NOW);
    expect(parsed).toEqual({ ok: true, repaired: true, save });
  });

  it('gives a legacy save a season slice aligned to the clock at migration time', () => {
    const { legacy } = legacySave();
    const later = NOW + 30 * 86_400_000;
    const migrated = normalizeSave(legacy, later);
    expect(migrated).not.toBeNull();
    const save = migrated as SaveV1;
    expect(save.season).toEqual(createSeasonState(seasonIndexForDay(later)));
    expect(save.season.seasonIndex).toBe(seasonIndexForDay(NOW) + 1);
    expect(save.story).toEqual({ readIds: [] });
    expect(save.economy.coins).toBe(1234);
    expect(save.onboarding).toEqual({ completed: true, tipsSeen: ['tap-hint'] });
    expect(save.sprint.bestScore).toBe(777);
  });

  it('keeps a custom slice when only the other slice is missing', () => {
    const fresh = createFreshSave(NOW, { seed: 42 });
    const customSeason = { ...createSeasonState(3), points: 42 };

    const withoutStory: Record<string, unknown> = { ...fresh };
    delete withoutStory.story;
    const withSeason = normalizeSave({ ...withoutStory, season: customSeason }, NOW);
    expect(withSeason?.story).toEqual({ readIds: [] });
    expect(withSeason?.season).toEqual(customSeason);

    const withoutSeason: Record<string, unknown> = { ...fresh };
    delete withoutSeason.season;
    const withStory = normalizeSave({ ...withoutSeason, story: { readIds: ['empty_pocket'] } }, NOW);
    expect(withStory?.story).toEqual({ readIds: ['empty_pocket'] });
    expect(withStory?.season).toEqual(createSeasonState(seasonIndexForDay(NOW)));
  });

  it('sanitizes invalid story and season values', () => {
    const base = makeSave(NOW);
    const clockInSeason2 = Date.UTC(2026, 0, 1) + 2 * SEASON_DURATION_MS + 1000;
    const sanitized = normalizeSave(
      {
        ...base,
        season: {
          seasonIndex: -5,
          points: 'x',
          claimedGoalIds: ['daily_goals', 'bogus', 'daily_goals'],
          claimedTierIds: ['tier_20', 'tier_999'],
          counters: { dailyGoals: 'x', sprintRounds: -1 },
          history: 'nope',
        },
        story: { readIds: ['skyline', 'nope', 'skyline'] },
      },
      clockInSeason2,
    );
    expect(sanitized).not.toBeNull();
    expect(sanitized?.season).toEqual({
      seasonIndex: seasonIndexForDay(clockInSeason2),
      points: 0,
      claimedGoalIds: ['daily_goals'],
      claimedTierIds: ['tier_20'],
      counters: { dailyGoals: 0, sprintRounds: 0, achievements: 0, relocations: 0 },
      history: [],
    });
    expect(sanitized?.story).toEqual({ readIds: ['skyline'] });

    const negativePoints = normalizeSave(
      { ...base, season: { ...createSeasonState(0), points: -3 } },
      clockInSeason2,
    );
    expect(negativePoints?.season.points).toBe(0);

    const storedAhead = normalizeSave(
      { ...base, season: { ...createSeasonState(7), points: 10 } },
      clockInSeason2,
    );
    expect(storedAhead?.season.seasonIndex).toBe(7);
  });

  it('caps season history to the last 12 valid entries', () => {
    const valid = Array.from({ length: 20 }, (_, index) => ({
      seasonIndex: index,
      points: index * 10,
      rank: index + 1,
      rewardRp: index,
    }));
    const history = [
      { seasonIndex: 'x', points: 1, rank: 1, rewardRp: 1 },
      'junk',
      null,
      { seasonIndex: 1, points: 2, rank: 0, rewardRp: 'nope' },
      ...valid,
    ];
    const save = normalizeSave(
      { ...makeSave(NOW), season: { ...createSeasonState(0), history } },
      NOW,
    );
    expect(save?.season.history).toHaveLength(SEASON_HISTORY_LIMIT);
    expect(save?.season.history).toEqual(
      valid.slice(-SEASON_HISTORY_LIMIT).map((entry) => ({
        seasonIndex: entry.seasonIndex,
        points: entry.points,
        rank: entry.rank,
        rewardRp: entry.rewardRp,
      })),
    );
  });

  it('clamps well-formed history entries: rank at least 1, values non-negative integers', () => {
    const history = [
      { seasonIndex: 2.9, points: -4, rank: 0, rewardRp: -2 },
      { seasonIndex: 3, points: 12.7, rank: -3, rewardRp: 5.9 },
    ];
    const save = normalizeSave(
      { ...makeSave(NOW), season: { ...createSeasonState(0), history } },
      NOW,
    );
    expect(save?.season.history).toEqual([
      { seasonIndex: 2, points: 0, rank: 1, rewardRp: 0 },
      { seasonIndex: 3, points: 12, rank: 1, rewardRp: 5 },
    ]);
  });

  it('round-trips a migrated save with repaired false', () => {
    const save = makeSave(NOW, {
      story: { readIds: ['empty_pocket'] },
      season: {
        ...createSeasonState(2),
        points: 50,
        claimedGoalIds: ['daily_goals'],
        claimedTierIds: ['tier_20'],
        history: [{ seasonIndex: 1, points: 120, rank: 2, rewardRp: 60 }],
      },
    });
    expect(parseSave(serializeSave(save), NOW)).toEqual({
      ok: true,
      repaired: false,
      save,
    });
  });

  it('New Game resets story and season while keeping settings', () => {
    const prev = makeSave(NOW, {
      settings: { sfx: false, music: true, reduceMotion: true },
      story: { readIds: ['empty_pocket', 'first_stall'] },
      season: {
        ...createSeasonState(0),
        points: 99,
        claimedGoalIds: ['daily_goals'],
        claimedTierIds: ['tier_20'],
        history: [{ seasonIndex: 0, points: 50, rank: 2, rewardRp: 60 }],
      },
    });
    const next = newGameSave(prev.settings, NOW, 7);
    expect(next.story).toEqual({ readIds: [] });
    expect(next.season).toEqual(createSeasonState(seasonIndexForDay(NOW)));
    expect(next.settings).toEqual(prev.settings);
  });
});

describe('serializeSave / parseSave', () => {
  const fresh = createFreshSave(NOW, { seed: 123, settings: { reduceMotion: true } });

  it('serializes to JSON that parses back to the same save', () => {
    expect(JSON.parse(serializeSave(fresh))).toEqual(fresh);
  });

  it('round-trips a fresh save with repaired false', () => {
    expect(parseSave(serializeSave(fresh), NOW)).toEqual({
      ok: true,
      repaired: false,
      save: fresh,
    });
  });

  it('rejects invalid JSON', () => {
    expect(parseSave('{not json', NOW)).toEqual({ ok: false, reason: 'invalid-json' });
  });

  it('rejects unsupported versions and unusable roots', () => {
    expect(parseSave(JSON.stringify({ version: 2 }), NOW)).toEqual({
      ok: false,
      reason: 'unsupported-or-unusable',
    });
    expect(parseSave('null', NOW).ok).toBe(false);
    expect(parseSave('[]', NOW).ok).toBe(false);
    expect(parseSave(JSON.stringify({ version: '1' }), NOW).ok).toBe(false);
  });

  it('repairs a version-1 save with extra keys', () => {
    const raw = JSON.stringify({ ...makeSave(NOW), extra: true });
    const result = parseSave(raw, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.repaired).toBe(true);
    expect('extra' in result.save).toBe(false);
  });
});

describe('normalizeSave', () => {
  it('returns null for non-v1 roots and never throws', () => {
    const values: unknown[] = [undefined, null, 0, 'x', [], {}, { version: 2 }, { version: '1' }];
    for (const value of values) {
      expect(() => normalizeSave(value, NOW)).not.toThrow();
      expect(normalizeSave(value, NOW)).toBeNull();
    }
  });

  it('fills defaults for a bare version-1 object', () => {
    const save = normalizeSave({ version: 1 }, NOW);
    expect(save).not.toBeNull();
    expect(save?.meta.seed).toBe(1);
    expect(save?.meta.createdAt).toBe(NOW);
    expect(save?.economy.levels).toEqual([0, 0, 0, 0, 0, 0]);
    expect(save?.daily.dayKey).toBe(TODAY);
    expect(save?.daily.goals).toHaveLength(3);
    expect(save?.rp.nextEntryId).toBe(1);
  });

  it('does not mutate its input', () => {
    const input: unknown = JSON.parse(JSON.stringify(makeSave(NOW, { economy: { coins: -5 } })));
    const snapshot: unknown = JSON.parse(JSON.stringify(input));
    normalizeSave(input, NOW);
    expect(input).toEqual(snapshot);
  });

  it('clamps numbers, levels and counters', () => {
    const save = normalizeSave(
      {
        version: 1,
        economy: {
          coins: -5,
          levels: [1, -2, 3.7, 'x', Infinity],
          relocationCount: -3,
          cityLifetimeCoins: Number.NaN,
          permanentBonusPct: -1,
          lifetimeCoinsEarned: Infinity,
          counters: { taps: -1, levelsBought: 2.9, adsWatched: 'x', offlineHauls: Infinity },
          bestLevelByTier: [2, 0, 0, 0, 0, 0],
        },
        boost: { remainingMs: 10 * 60 * 60 * 1000, cooldownMs: 999_999 },
        ads: { dayKey: 'not-a-date', watchedToday: 999 },
      },
      NOW,
    );
    expect(save?.economy.coins).toBe(0);
    expect(save?.economy.levels).toEqual([1, 0, 3, 0, 0, 0]);
    expect(save?.economy.relocationCount).toBe(0);
    expect(save?.economy.cityLifetimeCoins).toBe(0);
    expect(save?.economy.permanentBonusPct).toBe(0);
    expect(save?.economy.lifetimeCoinsEarned).toBe(0);
    expect(save?.economy.counters).toEqual({
      taps: 0,
      levelsBought: 2,
      adsWatched: 0,
      offlineHauls: 0,
    });
    expect(save?.economy.bestLevelByTier[0]).toBe(2);
    expect(save?.economy.deals).toEqual([0, 0, 0, 0, 0, 0]);
    expect(save?.boost).toEqual({ remainingMs: 3 * 60 * 60 * 1000, cooldownMs: 5 * 60 * 1000 });
    expect(save?.ads).toEqual({ dayKey: TODAY, watchedToday: 20 });
  });

  it('keeps the RP ledger valid and deduped and advances nextEntryId', () => {
    const save = normalizeSave(
      {
        version: 1,
        rp: {
          nextEntryId: 1,
          entries: [
            { id: 3, at: 10, type: 'ad', amount: 5, source: 'ad:1' },
            { id: 3, at: 11, type: 'ad', amount: 9, source: 'ad:dup' },
            { id: -1, at: 1, type: 'ad', amount: 5, source: 'x' },
            { id: 4, at: -1, type: 'ad', amount: 5, source: 'x' },
            { id: 5, at: 1, type: 'bogus', amount: 5, source: 'x' },
            { id: 6, at: 1, type: 'ad', amount: 0, source: 'x' },
            { id: 7, at: 1, type: 'ad', amount: 5, source: '   ' },
            { id: 8, at: 1, type: 'engagement', amount: 2, source: 'daily' },
          ],
        },
      },
      NOW,
    );
    expect(save?.rp.entries.map((entry) => entry.id)).toEqual([3, 8]);
    expect(save?.rp.nextEntryId).toBe(9);
  });

  it('filters unknown and duplicate staff and achievement ids', () => {
    const save = normalizeSave(
      {
        version: 1,
        staff: {
          unlockedIds: ['cashier', 'cashier', 'nope'],
          claimedSetIds: ['street-crew', 'street-crew', 'x'],
        },
        achievements: { claimedIds: ['hustle-badge', 'hustle-badge', 'nope'] },
      },
      NOW,
    );
    expect(save?.staff).toEqual({ unlockedIds: ['cashier'], claimedSetIds: ['street-crew'] });
    expect(save?.achievements).toEqual({ claimedIds: ['hustle-badge'] });
  });

  it('trusts a valid stored daily slice', () => {
    const save = normalizeSave(
      { version: 1, daily: { dayKey: TODAY, bracketAtRoll: 4, goals: VALID_GOALS } },
      NOW,
    );
    expect(save?.daily.goals).toEqual(VALID_GOALS);
    expect(save?.daily.bracketAtRoll).toBe(4);
  });

  it('filters claimed template ids to the final goals', () => {
    const save = normalizeSave(
      {
        version: 1,
        daily: {
          dayKey: TODAY,
          bracketAtRoll: 0,
          goals: VALID_GOALS,
          claimedTemplateIds: ['taps', 'taps', 'sprint_win'],
        },
      },
      NOW,
    );
    expect(save?.daily.claimedTemplateIds).toEqual(['taps']);
  });

  it('rerolls daily goals with the wrong length', () => {
    expectRerolled([goal('taps'), goal('earn_coins')]);
  });

  it('rerolls daily goals with a duplicate template', () => {
    expectRerolled([goal('taps'), goal('taps'), goal('watch_ads')]);
  });

  it('rerolls daily goals with an unknown template', () => {
    expectRerolled([
      goal('taps'),
      goal('earn_coins'),
      goal('not-a-template' as unknown as DailyTemplateId),
    ]);
  });

  it('rerolls daily goals with a bad difficulty', () => {
    expectRerolled([
      goal('taps'),
      goal('earn_coins', { difficulty: 'Nope' as unknown as DailyGoal['difficulty'] }),
      goal('watch_ads'),
    ]);
  });

  it('rerolls daily goals with a non-positive target', () => {
    expectRerolled([goal('taps', { target: 0 }), goal('earn_coins'), goal('watch_ads')]);
  });

  it('rerolls daily goals with a non-integer baseRp', () => {
    expectRerolled([goal('taps', { baseRp: 1.5 }), goal('earn_coins'), goal('watch_ads')]);
  });

  it('rerolls daily goals with a non-positive rp', () => {
    expectRerolled([goal('taps'), goal('earn_coins', { rp: -1 }), goal('watch_ads')]);
  });

  it('rerolls daily goals with a negative bracket', () => {
    expectRerolled(VALID_GOALS, -1);
  });

  it('rerolls daily goals with a non-integer bracket', () => {
    expectRerolled(VALID_GOALS, 1.5);
  });

  it('rerolls when the stored daily day key is invalid even with valid goals', () => {
    const save = normalizeSave(
      { version: 1, daily: { dayKey: 'nope', bracketAtRoll: 2, goals: VALID_GOALS } },
      NOW,
    );
    if (!save) throw new Error('expected a normalized save');
    expect(save.daily.dayKey).toBe(TODAY);
    const expected = rollDailyGoals(save, TODAY);
    expect(save.daily.goals).toEqual(expected.goals);
    expect(save.daily.bracketAtRoll).toBe(expected.bracketAtRoll);
  });

  it('clamps the streak and cleans the sprint history', () => {
    const save = normalizeSave(
      {
        version: 1,
        streak: { lastClaimDate: 'not-a-date', cycleDay: 99 },
        sprint: {
          stage: 0,
          wins: -2,
          roundsPlayed: 2.9,
          bestScore: -5,
          winningDays: ['2027-01-02', 'bad', '2027-01-01', '2027-01-02'],
        },
      },
      NOW,
    );
    expect(save?.streak).toEqual({ lastClaimDate: null, cycleDay: 7 });
    expect(save?.sprint).toEqual({
      stage: 1,
      wins: 0,
      roundsPlayed: 2,
      bestScore: 0,
      winningDays: ['2027-01-01', '2027-01-02'],
    });
  });

  it('keeps a valid backward day key instead of replacing it', () => {
    const save = normalizeSave(
      {
        version: 1,
        daily: { dayKey: '2020-01-01', bracketAtRoll: 0, goals: VALID_GOALS },
        ads: { dayKey: '2020-01-02', watchedToday: 3 },
      },
      NOW,
    );
    expect(save?.daily.dayKey).toBe('2020-01-01');
    expect(save?.ads.dayKey).toBe('2020-01-02');
  });

  it('falls back for an invalid seed and keeps a valid unsigned seed', () => {
    for (const seed of ['x', -1, 2 ** 32, 1.5, Number.NaN, Infinity, null]) {
      expect(normalizeSave({ version: 1, meta: { seed } }, NOW)?.meta.seed).toBe(1);
    }
    expect(normalizeSave({ version: 1, meta: { seed: 4294967295 } }, NOW)?.meta.seed).toBe(
      4294967295,
    );
  });

  it('falls back to now for invalid timestamps', () => {
    const meta = normalizeSave(
      { version: 1, meta: { createdAt: -1, lastSeenAt: Infinity, lastSavedAt: 'x' } },
      NOW,
    )?.meta;
    expect(meta).toMatchObject({ createdAt: NOW, lastSeenAt: NOW, lastSavedAt: NOW });
  });

  it('falls back for non-boolean settings', () => {
    const save = normalizeSave(
      { version: 1, settings: { sfx: 'yes', music: 0, reduceMotion: null } },
      NOW,
    );
    expect(save?.settings).toEqual({ sfx: true, music: true, reduceMotion: false });
  });

  it('defaults missing avatar data and sanitizes unknown cosmetic IDs', () => {
    expect(normalizeAvatar(undefined)).toEqual(DEFAULT_AVATAR);
    expect(
      normalizeAvatar({
        skinTone: 'skin_06',
        hairstyle: 'not-a-style',
        hairColor: 'hair_copper',
        outfit: null,
        accessory: 'accessory_glasses',
      }),
    ).toEqual({
      ...DEFAULT_AVATAR,
      skinTone: 'skin_06',
      hairColor: 'hair_copper',
      accessory: 'accessory_glasses',
    });
  });

  it('preserves valid avatar choices through save normalization', () => {
    const avatar = {
      skinTone: 'skin_05',
      hairstyle: 'hair_braids',
      hairColor: 'hair_brown',
      outfit: 'outfit_overalls',
      accessory: 'accessory_headwrap',
    };
    expect(normalizeSave({ ...makeSave(NOW), avatar }, NOW)?.avatar).toEqual(avatar);
  });

  it('dedupes known onboarding tips', () => {
    const save = normalizeSave(
      {
        version: 1,
        onboarding: { completed: 'yes', tipsSeen: ['tap-hint', 'tap-hint', 'bogus', 'boost-hint'] },
      },
      NOW,
    );
    expect(save?.onboarding).toEqual({ completed: false, tipsSeen: ['tap-hint', 'boost-hint'] });
  });

  it('raises bestLevelByTier to at least the current levels', () => {
    const save = normalizeSave(
      { version: 1, economy: { levels: [5, 0, 0, 0, 0, 0], bestLevelByTier: [2, 0, 0, 0, 0, 0] } },
      NOW,
    );
    expect(save?.economy.bestLevelByTier).toEqual([5, 0, 0, 0, 0, 0]);
  });

  it('drops unknown keys', () => {
    const save = normalizeSave(
      { version: 1, extra: 1, economy: { coins: 1, extra: 2 } },
      NOW,
    ) as SaveV1 & { extra?: unknown };
    expect(save).not.toBeNull();
    expect('extra' in save).toBe(false);
    expect('extra' in save.economy).toBe(false);
  });
});

describe('newGameSave', () => {
  it('keeps settings, resets progress and rolls for the new day', () => {
    const progressed = makeSave(NOW, {
      settings: { sfx: false, music: false, reduceMotion: true },
      economy: { coins: 123456, levels: [3, 2, 1, 0, 0, 0], relocationCount: 2, lifetimeCoinsEarned: 999 },
      rp: {
        nextEntryId: 7,
        entries: [{ id: 6, at: NOW, type: 'ad', amount: 10, source: 'ad:1' }],
      },
      sprint: { stage: 4, wins: 2, roundsPlayed: 9, bestScore: 5000, winningDays: ['2027-01-01'] },
      staff: { unlockedIds: ['cashier'], claimedSetIds: [] },
      achievements: { claimedIds: ['hustle-badge'] },
    });
    const now2 = at(2027, 2, 10);
    const next = newGameSave(progressed.settings, now2, 999);

    expect(next.settings).toEqual({ sfx: false, music: false, reduceMotion: true });
    expect(next.meta.seed).toBe(999);
    expect(next.economy).toEqual(
      expect.objectContaining({
        coins: 0,
        levels: [0, 0, 0, 0, 0, 0],
        relocationCount: 0,
        lifetimeCoinsEarned: 0,
      }),
    );
    expect(next.rp).toEqual({ nextEntryId: 1, entries: [] });
    expect(next.sprint).toEqual({
      stage: 1,
      wins: 0,
      roundsPlayed: 0,
      bestScore: 0,
      winningDays: [],
    });
    expect(next.staff).toEqual({ unlockedIds: [], claimedSetIds: [] });
    expect(next.achievements).toEqual({ claimedIds: [] });
    expect(next.avatar).toEqual(DEFAULT_AVATAR);

    const dayKey = localDateKey(now2);
    expect(next.daily.dayKey).toBe(dayKey);
    expect(next.ads.dayKey).toBe(dayKey);
    const expected = rollDailyGoals(next, dayKey);
    expect(next.daily.goals).toEqual(expected.goals);
    expect(next.daily.bracketAtRoll).toBe(expected.bracketAtRoll);
  });
});
