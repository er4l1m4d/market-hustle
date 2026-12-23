/**
 * Music manifest and the pure layer-targeting rules for the WebAudio engine.
 *
 * No store, React or DOM here: `musicLayerTargets` is a pure function of a
 * SaveV1 snapshot plus the runtime Sprint/music/visibility flags.
 */

import { boostActive } from '../game/economy';
import { relocationPreview } from '../game/relocation';
import type { SaveV1 } from '../game/types';

export const MUSIC_TRACKS = {
  base: '/audio/music/base.ogg',
  groove: '/audio/music/groove.ogg',
  lift: '/audio/music/lift.ogg',
  sprint: '/audio/music/sprint.ogg',
} as const;

export type MusicTrack = keyof typeof MUSIC_TRACKS;

/** The three layers that loop for the whole session and crossfade in place. */
export const MAIN_LAYERS = ['base', 'groove', 'lift'] as const;
export type MainLayer = (typeof MAIN_LAYERS)[number];

/** Fade time for the looping city layers, in seconds. */
export const MAIN_FADE_S = 0.8;
/** Fade time for the Sprint layer, in seconds. */
export const SPRINT_FADE_S = 0.6;

export interface MusicLayerTargets {
  base: number;
  groove: number;
  lift: number;
  sprint: number;
}

/**
 * Gain target (0 or 1) per layer. Sprint takes over completely while active;
 * otherwise base always plays, groove joins after a relocation or while
 * boosted/ready, and lift joins only while boosted or ready.
 */
export function musicLayerTargets(
  save: SaveV1,
  sprintActive: boolean,
  musicEnabled: boolean,
  visible: boolean,
): MusicLayerTargets {
  if (!musicEnabled || !visible) return { base: 0, groove: 0, lift: 0, sprint: 0 };
  if (sprintActive) return { base: 0, groove: 0, lift: 0, sprint: 1 };

  const boostOrReady = boostActive(save) || relocationPreview(save).canRelocate;
  return {
    base: 1,
    groove: save.economy.relocationCount >= 1 || boostOrReady ? 1 : 0,
    lift: boostOrReady ? 1 : 0,
    sprint: 0,
  };
}
