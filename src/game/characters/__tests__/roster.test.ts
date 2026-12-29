import { describe, expect, it } from 'vitest';
import { getCharacterAnimation, getCharacterFrame } from '../animation';
import { CHARACTER_ROLES, CHARACTER_ROSTER, getCharactersByRole } from '../roster';
import { createCharacterVariation, resolveCharacter } from '../variation';

describe('character roster', () => {
  it('includes every role with stable, unique IDs', () => {
    expect(new Set(CHARACTER_ROSTER.map((character) => character.id)).size).toBe(CHARACTER_ROSTER.length);
    for (const role of CHARACTER_ROLES) expect(getCharactersByRole(role).length).toBeGreaterThan(0);
  });

  it('provides an appropriate action set for each archetype', () => {
    expect(getCharactersByRole('employee').every((character) => character.actions.includes('work'))).toBe(true);
    expect(getCharactersByRole('customer').every((character) => character.actions.includes('walk'))).toBe(true);
    expect(getCharactersByRole('special').every((character) => character.actions.includes('celebrate'))).toBe(true);
  });

  it('generates deterministic but ID-specific procedural appearances', () => {
    expect(createCharacterVariation('guest-104', 'customer')).toEqual(createCharacterVariation('guest-104', 'customer'));
    expect(createCharacterVariation('guest-104', 'customer')).not.toEqual(createCharacterVariation('guest-105', 'customer'));
    expect(resolveCharacter('employee-77', 'employee').actions).toContain('work');
  });

  it('keeps animation frames bounded and supports reduced motion', () => {
    for (const action of ['idle', 'walk', 'work', 'celebrate'] as const) {
      const animation = getCharacterAnimation(action);
      expect(animation.frames.length).toBeGreaterThan(1);
      expect(getCharacterFrame(action, 100000)).toBeDefined();
      expect(getCharacterFrame(action, 500, true)).toEqual(animation.frames[0]);
    }
  });
});
