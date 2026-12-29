import type { SaveAvatar } from './types';

/**
 * Stable cosmetic IDs for the player avatar. Art can be added to these slots
 * without changing save data or generating every possible outfit combination.
 */
export const AVATAR_OPTIONS = {
  skinTone: ['skin_01', 'skin_02', 'skin_03', 'skin_04', 'skin_05', 'skin_06'],
  hairstyle: ['hair_short', 'hair_curly', 'hair_braids', 'hair_locs', 'hair_bun'],
  hairColor: ['hair_black', 'hair_brown', 'hair_copper', 'hair_blonde'],
  outfit: ['outfit_market_apron', 'outfit_casual', 'outfit_overalls', 'outfit_formal'],
  accessory: ['none', 'accessory_cap', 'accessory_headwrap', 'accessory_glasses', 'accessory_earrings'],
} as const;

export const DEFAULT_AVATAR: SaveAvatar = {
  skinTone: 'skin_03',
  hairstyle: 'hair_short',
  hairColor: 'hair_black',
  outfit: 'outfit_market_apron',
  accessory: 'none',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Normalize partial/old/corrupt avatar data to known cosmetic IDs. */
export function normalizeAvatar(value: unknown): SaveAvatar {
  const raw = isRecord(value) ? value : {};
  return {
    skinTone: isOption('skinTone', raw.skinTone),
    hairstyle: isOption('hairstyle', raw.hairstyle),
    hairColor: isOption('hairColor', raw.hairColor),
    outfit: isOption('outfit', raw.outfit),
    accessory: isOption('accessory', raw.accessory),
  };
}

function isOption<K extends keyof typeof AVATAR_OPTIONS>(
  slot: K,
  value: unknown,
): (typeof AVATAR_OPTIONS)[K][number] {
  const options = AVATAR_OPTIONS[slot] as readonly string[];
  return (typeof value === 'string' && options.includes(value)
    ? value
    : DEFAULT_AVATAR[slot]) as (typeof AVATAR_OPTIONS)[K][number];
}
