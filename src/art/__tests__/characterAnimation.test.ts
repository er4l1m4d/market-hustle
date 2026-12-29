import { describe, expect, it } from 'vitest';
import { CHARACTER_ANIMATIONS, getCharacterAnimationFrame } from '../characters/animation';

describe('character animation system', () => {
  it('defines separate idle, work and walk loops', () => {
    expect(CHARACTER_ANIMATIONS.idle).toHaveLength(2);
    expect(CHARACTER_ANIMATIONS.work).toHaveLength(4);
    expect(CHARACTER_ANIMATIONS.walk).toHaveLength(4);
  });
  it('advances work and walk on the pixel grid', () => {
    expect(getCharacterAnimationFrame('work', 90, false)).not.toEqual(getCharacterAnimationFrame('work', 0, false));
    expect(getCharacterAnimationFrame('walk', 150, false)).not.toEqual(getCharacterAnimationFrame('walk', 0, false));
  });
  it('freezes every action when reduced motion is enabled', () => {
    for (const action of ['idle', 'work', 'walk'] as const) {
      expect(getCharacterAnimationFrame(action, 9000, true)).toEqual(getCharacterAnimationFrame(action, 0, true));
    }
  });
});