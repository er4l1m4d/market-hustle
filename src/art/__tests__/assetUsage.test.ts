import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ASSET_USAGE, CITY_ATLAS_KEYS, usageFor } from '../assetUsage';

interface AtlasJson {
  sprites: { name: string }[];
}

function readSpriteNames(atlasKey: string): string[] {
  const raw = readFileSync(resolve(process.cwd(), 'public/art', `${atlasKey}.json`), 'utf8');
  const parsed = JSON.parse(raw) as AtlasJson;
  return parsed.sprites.map((sprite) => sprite.name);
}

const commonNames = readSpriteNames('common');
const cityNames = Object.fromEntries(
  CITY_ATLAS_KEYS.map((key) => [key, readSpriteNames(key)]),
) as Record<(typeof CITY_ATLAS_KEYS)[number], string[]>;
const generatedNames = (
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'src/art/assets/generated_v1.json'), 'utf8'),
  ) as AtlasJson
).sprites.map((sprite) => sprite.name);
const allEntries = [...commonNames, ...Object.values(cityNames).flat()];
const baseUnion = new Set(allEntries);
const union = new Set([...allEntries, ...generatedNames]);
const sortedUnion = [...union].sort();

const BACKGROUND_LAYERS = ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground'] as const;

describe('art pack inventory', () => {
  it('has 345 atlas sprite entries: 177 common plus six 28-sprite city atlases', () => {
    expect(
      commonNames.length,
      `Expected 177 common sprites, found ${String(commonNames.length)}`,
    ).toBe(177);
    for (const city of CITY_ATLAS_KEYS) {
      expect(
        cityNames[city].length,
        `Expected 28 sprites in ${city}.json, found ${String(cityNames[city].length)}`,
      ).toBe(28);
    }
    expect(allEntries).toHaveLength(345);
  });

  it('has 305 unique sprite names because bg_* and hq_tower_* are shared across atlases', () => {
    const appearances = new Map<string, number>();
    for (const name of allEntries) appearances.set(name, (appearances.get(name) ?? 0) + 1);
    const shared = [...appearances.entries()].filter(([, count]) => count > 1).map(([name]) => name);
    expect(
      baseUnion.size,
      `Expected 305 unique sprite names (345 entries minus shared bg_*/hq_tower_*); found ${String(union.size)}`,
    ).toBe(305);
    expect(shared.sort()).toEqual([
      'bg_ground',
      'bg_midground',
      'bg_sky',
      'bg_skyline',
      'hq_tower_flash',
      'hq_tower_icon',
      'hq_tower_idle',
      'hq_tower_locked',
    ]);
  });
});

describe('asset usage registry', () => {
  it('maps every sprite name in the pack', () => {
    const missing = sortedUnion.filter((name) => !Object.hasOwn(ASSET_USAGE, name));
    expect(missing, `Unmapped sprites: ${missing.join(', ')}`).toEqual([]);
  });

  it('does not map sprite names that are absent from the pack', () => {
    const unknown = Object.keys(ASSET_USAGE)
      .filter((name) => !union.has(name))
      .sort();
    expect(unknown, `Unknown sprite names in ASSET_USAGE: ${unknown.join(', ')}`).toEqual([]);
  });

  it('gives every mapping a non-empty surface and description', () => {
    const invalid = Object.entries(ASSET_USAGE).flatMap(([name, mappings]) =>
      mappings.length === 0
        ? [name]
        : mappings
            .filter((mapping) => mapping.surface.trim().length === 0 || mapping.how.trim().length === 0)
            .map(() => name),
    );
    expect(invalid.sort()).toEqual([]);
    expect(usageFor('coin').length).toBeGreaterThan(0);
    expect(usageFor('not_a_sprite')).toEqual([]);
    expect(usageFor('toString')).toEqual([]);
  });

  it('maps every font glyph to PixelText / drawPixelText', () => {
    const fontNames = commonNames.filter((name) => name.startsWith('font_'));
    expect(fontNames).toHaveLength(44);
    for (const name of fontNames) {
      const mappings = usageFor(name);
      expect(mappings.length, `${name} has no mapping`).toBeGreaterThan(0);
      expect(
        mappings.some((mapping) => /PixelText|drawPixelText/.test(mapping.surface)),
        `${name} is not mapped to PixelText / drawPixelText`,
      ).toBe(true);
    }
  });

  it('maps all four background layers to CityBackdrop for every city atlas', () => {
    for (const city of CITY_ATLAS_KEYS) {
      for (const layer of BACKGROUND_LAYERS) {
        expect(cityNames[city]).toContain(layer);
        const mappings = usageFor(layer);
        expect(
          mappings.some((mapping) => mapping.surface.includes('CityBackdrop')),
          `${layer} (${city}) is not mapped to CityBackdrop`,
        ).toBe(true);
      }
    }
  });

  it('routes business, item, staff, badge and story sprites to their UI surfaces', () => {
    for (const name of sortedUnion) {
      const surfaces = usageFor(name)
        .map((mapping) => mapping.surface)
        .join(' | ');
      if (name.endsWith('_icon')) {
        expect(surfaces, `${name} should be drawn on UpgradesTab business cards`).toContain('UpgradesTab');
      } else if (/_locked$|_idle$|_flash$/.test(name)) {
        expect(surfaces, `${name} should be drawn on UpgradesTab cards`).toContain('UpgradesTab');
        expect(surfaces, `${name} should be drawn by the CityBackdrop hero`).toContain('CityBackdrop');
      } else if (name.startsWith('item_') || (name.startsWith('cust_') && name !== 'cust_heart')) {
        expect(surfaces, `${name} should be drawn by the CityBackdrop customer sim`).toContain('CityBackdrop');
      } else if (name.startsWith('staff_') || name.startsWith('perk_')) {
        expect(surfaces, `${name} should be composited by SpriteStaffCard`).toContain('SpriteStaffCard');
      } else if (name.startsWith('badge_')) {
        expect(surfaces, `${name} should be drawn on UpgradesTab business cards`).toContain('UpgradesTab');
      } else if (name.startsWith('story_') || name === 'chapter_card') {
        expect(surfaces, `${name} should be drawn by StoryScreen / StoryCard`).toContain('StoryScreen');
      }
    }
    for (const name of ['banner_welcome', 'city_wipe', 'tap_burst']) {
      expect(usageFor(name).map((mapping) => mapping.surface).join(' | ')).toContain('CityBackdrop');
    }
    for (const name of ['truck', 'levelup']) {
      const surfaces = usageFor(name)
        .map((mapping) => mapping.surface)
        .join(' | ');
      expect(surfaces, `${name} needs a concrete screen surface`).toMatch(/RelocationBar|UpgradesTab/);
    }
    expect(usageFor('season_banner').map((mapping) => mapping.surface).join(' | ')).toContain('SeasonScreen');
    for (const name of ['icon_crew', 'icon_watch_ad', 'boost_x2', 'boost_hours', 'goal_done', 'goal_empty', 'flame_1', 'flame_2', 'flame_3', 'streak_freeze', 'cust_heart', 'coin', 'rp', 'icon_wallet', 'trophy', 'podium', 'rank_1', 'rank_2', 'rank_3']) {
      expect(usageFor(name).length, `${name} should be mapped to at least one surface`).toBeGreaterThan(0);
    }
  });
});
