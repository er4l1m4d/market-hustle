/**
 * Modular player character renderer.
 * Composition, cosmetic selection and animation timing stay independent.
 */
import type { SaveAvatar } from '../game/types';
import type { StageContext } from './cityStage';
import { getCharacterAnimationFrame } from './characters/animation';
import {
  drawAccessoryLayer, drawBodyLayer, drawHairLayer, drawHeadLayer, drawShadowLayer,
} from './characters/layers';
import { CHARACTER_LAYER_ORDER, type CharacterAction, type CharacterDrawState, type CharacterLayerRenderer, type CharacterLayerId } from './characters/types';

export type PlayerAvatarAction = CharacterAction;

export const PLAYER_CHARACTER_LAYER_RENDERERS: Readonly<Record<CharacterLayerId, CharacterLayerRenderer>> = {
  shadow: drawShadowLayer,
  body: drawBodyLayer,
  head: drawHeadLayer,
  hair: drawHairLayer,
  accessory: drawAccessoryLayer,
};

/** Draws a shopkeeper with a shared foot anchor and deterministic reduced-motion pose. */
export function drawPlayerAvatar(
  ctx: StageContext,
  avatar: SaveAvatar,
  elapsedMs: number,
  reduceMotion: boolean,
  action: PlayerAvatarAction = 'idle',
): void {
  const x = 37;
  const floor = 282;
  const animation = getCharacterAnimationFrame(action, elapsedMs, reduceMotion);
  const state: CharacterDrawState = {
    ctx, avatar, x, floor,
    bob: animation.bob,
    action,
    frame: reduceMotion ? 0 : Math.floor(Math.max(0, elapsedMs) / (action === 'walk' ? 150 : 190)) % 4,
    phase: animation.legOffset,
  };
  for (const layerId of CHARACTER_LAYER_ORDER) PLAYER_CHARACTER_LAYER_RENDERERS[layerId](state);
}
