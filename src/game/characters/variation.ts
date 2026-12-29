import { CHARACTER_ROSTER, getCharactersByRole } from './roster';
import type { CharacterAppearance, CharacterDefinition, CharacterRole } from './types';

const SKIN_TONES = ['754632', '8b523b', 'b97859', 'c98568', 'd69a78', 'e0a47f'] as const;
const HAIR_STYLES = ['short', 'bob', 'braids', 'locs', 'bun', 'fade', 'ponytail', 'wrap'] as const;
const HAIR_COLORS = ['211a18', '34251f', '56312a', 'c8c5b9'] as const;
const OUTFITS = ['tunic', 'frock', 'hoodie', 'vest', 'apron', 'jacket'] as const;
const ACCENTS = ['4f9288', 'd49a43', 'bd6b59', '6687a2', '9b7198'] as const;
const ACCESSORIES = [null, 'cap', 'glasses', 'headband', 'earrings'] as const;

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pick<T>(values: readonly T[], seed: number, salt: number): T {
  return values[(seed + salt * 2654435761 >>> 0) % values.length]!;
}

/** Stable appearance from an entity ID; no runtime RNG means no visual flicker. */
export function createCharacterVariation(id: string, role: CharacterRole): CharacterAppearance {
  const seed = hashString(id);
  const base = getCharactersByRole(role);
  const template = base[seed % Math.max(base.length, 1)] ?? CHARACTER_ROSTER[0]!;
  return {
    skin: pick(SKIN_TONES, seed, 1),
    hair: pick(HAIR_STYLES, seed, 2),
    hairColor: pick(HAIR_COLORS, seed, 3),
    outfit: role === 'employee' ? 'apron' : pick(OUTFITS, seed, 4),
    accent: pick(ACCENTS, seed, 5),
    accessory: pick(ACCESSORIES, seed, 6) ?? template.appearance.accessory,
  };
}

export function resolveCharacter(id: string, role: CharacterRole): CharacterDefinition {
  const appearance = createCharacterVariation(id, role);
  return {
    id,
    name: id.split(/[-_]/).slice(1).join(' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Market visitor',
    role,
    rarity: 'common',
    personality: 'A familiar face around the market.',
    actions: role === 'employee' ? ['idle', 'work', 'celebrate'] : ['idle', 'walk'],
    appearance,
  };
}
