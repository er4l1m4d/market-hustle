/**
 * Modular player character renderer.
 *
 * The scene owns timing and placement; this module composes independent
 * cosmetic layers in a stable back-to-front order. Future sprite-sheet layers
 * can replace individual renderers without changing save data or the scene.
 */
import type { SaveAvatar } from '../game/types';
import type { StageContext } from './cityStage';
import {
  drawAccessoryLayer,
  drawBodyLayer,
  drawHairLayer,
  drawHeadLayer,
  drawShadowLayer,
} from './characters/layers';
import type { CharacterAction, CharacterDrawState, CharacterLayerRenderer } from './characters/types';

export type PlayerAvatarAction = CharacterAction;

const LAYERS: readonly CharacterLayerRenderer[] = [
  drawShadowLayer,
  drawBodyLayer,
  drawHeadLayer,
  drawHairLayer,
  drawAccessoryLayer,
];

/**
 * Draw a compact shopkeeper anchored by the feet at the street.
 * Reduced motion disables idle bob and work-frame changes deterministically.
 */
export function drawPlayerAvatar(
  ctx: StageContext,
  avatar: SaveAvatar,
  elapsedMs: number,
  reduceMotion: boolean,
  action: PlayerAvatarAction = 'idle',
): void {
  const x = 37;
  const floor = 282;
  const bob = !reduceMotion && action === 'idle' ? Math.floor(elapsedMs / 520) % 2 : 0;
  const frame = !reduceMotion && action === 'work' ? Math.floor(elapsedMs / 90) % 2 : 0;
  const state: CharacterDrawState = { ctx, avatar, x, floor, bob, action, frame };
  for (const renderLayer of LAYERS) renderLayer(state);
}
