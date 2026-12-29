import { describe, expect, it } from 'vitest';
import { CHARACTER_PALETTE } from '../characters/palette';
import { CHARACTER_LAYER_ORDER } from '../characters/types';
import { PLAYER_CHARACTER_LAYER_RENDERERS } from '../playerAvatar';

describe('modular character art contract', () => {
  it('keeps a stable back-to-front layer order', () => {
    expect(CHARACTER_LAYER_ORDER).toEqual(['shadow', 'body', 'head', 'hair', 'accessory']);
    expect(Object.keys(PLAYER_CHARACTER_LAYER_RENDERERS)).toEqual([...CHARACTER_LAYER_ORDER]);
  });

  it('provides an independently addressable renderer for every layer', () => {
    for (const layer of CHARACTER_LAYER_ORDER) {
      expect(typeof PLAYER_CHARACTER_LAYER_RENDERERS[layer]).toBe('function');
    }
  });

  it('centralizes the visual palette without coupling it to save data', () => {
    expect(CHARACTER_PALETTE.ink).toBe('#241a3a');
    expect(CHARACTER_PALETTE.skin.skin_03).toBe('#b8754f');
    expect(CHARACTER_PALETTE.hair.hair_black).toBe('#25202a');
    expect(CHARACTER_PALETTE.outfit.outfit_market_apron).toBe('#39745a');
  });
});