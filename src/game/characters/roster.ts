import type { CharacterDefinition, CharacterRole } from './types';

/** Hand-authored roster. IDs are stable so scenes and saves can safely refer to them. */
export const CHARACTER_ROSTER: readonly CharacterDefinition[] = [
  { id: 'customer-mara', name: 'Mara', role: 'customer', rarity: 'common', personality: 'A cheerful regular who loves a good bargain.', actions: ['idle', 'walk'], appearance: { skin: 'c98568', hair: 'bob', hairColor: '34251f', outfit: 'frock', accent: 'e7a64b', accessory: null } },
  { id: 'customer-tobi', name: 'Tobi', role: 'customer', rarity: 'common', personality: 'Always in a hurry, but never skips his favourite stall.', actions: ['idle', 'walk'], appearance: { skin: '8b523b', hair: 'short', hairColor: '211a18', outfit: 'hoodie', accent: '4f9d91', accessory: 'cap' } },
  { id: 'customer-ada', name: 'Ada', role: 'customer', rarity: 'uncommon', personality: 'A curious browser who asks about everything.', actions: ['idle', 'walk'], appearance: { skin: 'e0a47f', hair: 'braids', hairColor: '38251f', outfit: 'tunic', accent: 'd47d62', accessory: 'glasses' } },
  { id: 'customer-kofi', name: 'Kofi', role: 'customer', rarity: 'uncommon', personality: 'A patient shopper with an eye for quality.', actions: ['idle', 'walk'], appearance: { skin: '603b30', hair: 'locs', hairColor: '211a18', outfit: 'vest', accent: 'd6a34b', accessory: null } },
  { id: 'employee-nia', name: 'Nia', role: 'employee', rarity: 'common', personality: 'Organised, quick, and always ready to help.', actions: ['idle', 'work', 'celebrate'], appearance: { skin: 'b97859', hair: 'bun', hairColor: '30211e', outfit: 'apron', accent: '4c9489', accessory: 'headband' } },
  { id: 'employee-emeka', name: 'Emeka', role: 'employee', rarity: 'common', personality: 'Steady hands and a warm welcome for every customer.', actions: ['idle', 'work', 'celebrate'], appearance: { skin: '754632', hair: 'fade', hairColor: '211a18', outfit: 'apron', accent: 'd49a43', accessory: null } },
  { id: 'employee-zara', name: 'Zara', role: 'employee', rarity: 'rare', personality: 'A creative problem-solver who keeps the shop humming.', actions: ['idle', 'work', 'celebrate'], appearance: { skin: 'd69a78', hair: 'ponytail', hairColor: '4a2922', outfit: 'jacket', accent: 'bd6b59', accessory: 'earrings' } },
  { id: 'owner-mr-ade', name: 'Mr. Ade', role: 'business_owner', rarity: 'uncommon', personality: 'A respected local trader with years of experience.', actions: ['idle', 'walk', 'work'], appearance: { skin: '8c5940', hair: 'lowcut', hairColor: '34251f', outfit: 'waistcoat', accent: 'c79a4d', accessory: 'glasses' } },
  { id: 'owner-madam-rose', name: 'Madam Rose', role: 'business_owner', rarity: 'rare', personality: 'A sharp negotiator who knows every supplier in town.', actions: ['idle', 'walk', 'work'], appearance: { skin: 'c98568', hair: 'wrap', hairColor: '56312a', outfit: 'wrapper', accent: '4f9288', accessory: 'beads' } },
  { id: 'special-mayor', name: 'Mayor Bell', role: 'special', rarity: 'rare', personality: 'The city connector who makes big things happen.', actions: ['idle', 'walk', 'celebrate'], appearance: { skin: 'e0a47f', hair: 'silver', hairColor: 'c8c5b9', outfit: 'formal', accent: 'd2a04b', accessory: 'sash' } },
  { id: 'special-traveller', name: 'The Traveller', role: 'special', rarity: 'legendary', personality: 'A mysterious visitor with stories from distant markets.', actions: ['idle', 'walk', 'celebrate'], appearance: { skin: 'a96d50', hair: 'hood', hairColor: '33251f', outfit: 'cloak', accent: '4e8d86', accessory: 'satchel' } },
] as const;

export const CHARACTER_ROLES: readonly CharacterRole[] = ['customer', 'employee', 'business_owner', 'special'];

export function getCharactersByRole(role: CharacterRole): readonly CharacterDefinition[] {
  return CHARACTER_ROSTER.filter((character) => character.role === role);
}

export function getCharacterById(id: string): CharacterDefinition | undefined {
  return CHARACTER_ROSTER.find((character) => character.id === id);
}
