/** Shared pixel palette keyed by the stable cosmetic IDs in the save contract. */
export const CHARACTER_PALETTE = {
  ink: '#241a3a',
  shadow: '#3b2a25',
  skin: {
    skin_01: '#f4c9a1', skin_02: '#dca477', skin_03: '#b8754f',
    skin_04: '#925536', skin_05: '#683b2b', skin_06: '#45291f',
  },
  hair: {
    hair_black: '#25202a', hair_brown: '#63402c', hair_copper: '#b65332', hair_blonde: '#e6bd62',
  },
  outfit: {
    outfit_market_apron: '#39745a', outfit_casual: '#4c8eb8',
    outfit_overalls: '#315a91', outfit_formal: '#28524d',
  },
} as const;

export function cosmeticColour<K extends keyof typeof CHARACTER_PALETTE>(
  group: K,
  id: string,
  fallback: string,
): string {
  const values = CHARACTER_PALETTE[group];
  if (typeof values === 'string') return values;
  return (values as Readonly<Record<string, string>>)[id] ?? fallback;
}
