import type { SaveAvatar } from '../../game/types';
import type { StageContext } from '../cityStage';

/** Stable back-to-front composition order for independently replaceable parts. */
export const CHARACTER_LAYER_ORDER = ['shadow', 'body', 'head', 'hair', 'accessory'] as const;
export type CharacterLayerId = (typeof CHARACTER_LAYER_ORDER)[number];
export type CharacterAction = 'idle' | 'work' | 'walk';

export interface CharacterDrawState {
  ctx: StageContext;
  avatar: SaveAvatar;
  x: number;
  floor: number;
  bob: number;
  action: CharacterAction;
  frame: number;
  phase: number;
}

export type CharacterLayerRenderer = (state: CharacterDrawState) => void;
