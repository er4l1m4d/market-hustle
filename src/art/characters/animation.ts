import type { CharacterAction } from './types';

export interface CharacterAnimationFrame {
  bob: number;
  legOffset: -1 | 0 | 1;
  armOffset: -1 | 0 | 1;
}

/** Small hand-authored loops; all frames snap to the logical pixel grid. */
export const CHARACTER_ANIMATIONS: Readonly<Record<CharacterAction, readonly CharacterAnimationFrame[]>> = {
  idle: [
    { bob: 0, legOffset: 0, armOffset: 0 },
    { bob: -1, legOffset: 0, armOffset: 0 },
  ],
  work: [
    { bob: 0, legOffset: 0, armOffset: 0 },
    { bob: -1, legOffset: 0, armOffset: 1 },
    { bob: 0, legOffset: 0, armOffset: 0 },
    { bob: 0, legOffset: 0, armOffset: -1 },
  ],
  walk: [
    { bob: 0, legOffset: -1, armOffset: 1 },
    { bob: -1, legOffset: 0, armOffset: 0 },
    { bob: 0, legOffset: 1, armOffset: -1 },
    { bob: -1, legOffset: 0, armOffset: 0 },
  ],
};

export function getCharacterAnimationFrame(
  action: CharacterAction,
  elapsedMs: number,
  reduceMotion: boolean,
): CharacterAnimationFrame {
  const frames = CHARACTER_ANIMATIONS[action];
  if (reduceMotion || action === 'idle') return frames[0];
  const frameDuration = action === 'walk' ? 150 : 190;
  return frames[Math.floor(Math.max(0, elapsedMs) / frameDuration) % frames.length];
}
