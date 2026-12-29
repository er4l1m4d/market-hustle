import type { CharacterAction, CharacterAnimation } from './types';

const ANIMATIONS: Record<CharacterAction, CharacterAnimation> = {
  idle: { durationMs: 1200, frames: [
    { bodyY: 0, armAngle: 0, legOffset: 0, sparkle: false },
    { bodyY: -1, armAngle: 2, legOffset: 0, sparkle: false },
    { bodyY: 0, armAngle: 0, legOffset: 0, sparkle: false },
    { bodyY: 1, armAngle: -2, legOffset: 0, sparkle: false },
  ] },
  walk: { durationMs: 520, frames: [
    { bodyY: 0, armAngle: -10, legOffset: -2, sparkle: false },
    { bodyY: -1, armAngle: 8, legOffset: 2, sparkle: false },
    { bodyY: 0, armAngle: 10, legOffset: 2, sparkle: false },
    { bodyY: -1, armAngle: -8, legOffset: -2, sparkle: false },
  ] },
  work: { durationMs: 760, frames: [
    { bodyY: 0, armAngle: -18, legOffset: 0, sparkle: false },
    { bodyY: -1, armAngle: 16, legOffset: 0, sparkle: false },
    { bodyY: 0, armAngle: -18, legOffset: 0, sparkle: false },
    { bodyY: 1, armAngle: 12, legOffset: 0, sparkle: false },
  ] },
  celebrate: { durationMs: 900, frames: [
    { bodyY: 0, armAngle: -28, legOffset: 0, sparkle: true },
    { bodyY: -3, armAngle: 28, legOffset: -1, sparkle: true },
    { bodyY: 0, armAngle: -28, legOffset: 1, sparkle: false },
    { bodyY: -2, armAngle: 28, legOffset: 0, sparkle: true },
  ] },
};

export function getCharacterAnimation(action: CharacterAction): CharacterAnimation {
  return ANIMATIONS[action];
}

export function getCharacterFrame(action: CharacterAction, elapsedMs: number, reducedMotion = false) {
  const animation = ANIMATIONS[action];
  if (reducedMotion) return animation.frames[0]!;
  const progress = ((Math.max(0, elapsedMs) % animation.durationMs) / animation.durationMs) * animation.frames.length;
  return animation.frames[Math.floor(progress)]!;
}
