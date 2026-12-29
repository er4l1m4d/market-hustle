/** Draw the player's customizable shopkeeper in the city scene. */
import type { SaveAvatar } from '../game/types';
import type { StageContext } from './cityStage';

const SKIN: Record<string, string> = {
  skin_01: '#f4c9a1', skin_02: '#dca477', skin_03: '#b8754f',
  skin_04: '#925536', skin_05: '#683b2b', skin_06: '#45291f',
};
const HAIR: Record<string, string> = {
  hair_black: '#25202a', hair_brown: '#63402c', hair_copper: '#b65332', hair_blonde: '#e6bd62',
};
const OUTFIT: Record<string, string> = {
  outfit_market_apron: '#39745a', outfit_casual: '#4c8eb8',
  outfit_overalls: '#315a91', outfit_formal: '#28524d',
};
const INK = '#241a3a';

function rect(ctx: StageContext, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

export type PlayerAvatarAction = 'idle' | 'work';

/**
 * Compact 16x30 logical-pixel shopkeeper, anchored by the feet at the street.
 * The optional work pose reacts to taps; reduced motion always renders a
 * deterministic still pose.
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
  const workFrame = !reduceMotion && action === 'work' ? Math.floor(elapsedMs / 90) % 2 : 0;
  const skin = SKIN[avatar.skinTone] ?? SKIN.skin_03 ?? '#b8754f';
  const hair = HAIR[avatar.hairColor] ?? HAIR.hair_black ?? '#25202a';
  const outfit = OUTFIT[avatar.outfit] ?? OUTFIT.outfit_market_apron ?? '#39745a';
  const outfitShade = avatar.outfit === 'outfit_overalls' ? '#203e70' : avatar.outfit === 'outfit_casual' ? '#356a8d' : '#28523d';
  const headY = floor - 27 + bob;
  const bodyY = floor - 16 + bob;

  // Ground shadow, shoes and legs.
  rect(ctx, x + 1, floor, 14, 1, '#3b2a25');
  rect(ctx, x + 2, floor - 5 + bob, 4, 4, '#49332b');
  rect(ctx, x + 9, floor - 5 + bob, 4, 4, '#49332b');
  rect(ctx, x + 1, floor - 1, 5, 1, INK);
  rect(ctx, x + 8, floor - 1, 6, 1, INK);

  // Torso silhouette and sleeves.
  rect(ctx, x + 3, bodyY, 9, 11, INK);
  rect(ctx, x + 4, bodyY, 7, 10, outfit);
  rect(ctx, x + 4, bodyY + 8, 7, 2, outfitShade);
  rect(ctx, x + 2, bodyY + 1, 2, 7, outfit);
  rect(ctx, x + 11, bodyY + 1, 2, 7, outfit);
  rect(ctx, x + 1, bodyY + 6, 2, 3, skin);
  if (action === 'work' && workFrame === 1) {
    rect(ctx, x + 12, bodyY + 1, 3, 2, skin);
    rect(ctx, x + 14, bodyY - 1, 2, 3, skin);
  } else {
    rect(ctx, x + 12, bodyY + 6, 2, 3, skin);
  }

  // Outfit details: apron, casual shirt, overalls or a formal jacket.
  if (avatar.outfit === 'outfit_market_apron') {
    rect(ctx, x + 5, bodyY + 1, 5, 8, '#d2a66c');
    rect(ctx, x + 6, bodyY + 2, 3, 5, '#39745a');
    rect(ctx, x + 7, bodyY + 7, 1, 1, '#f4c84d');
  } else if (avatar.outfit === 'outfit_overalls') {
    rect(ctx, x + 4, bodyY + 1, 2, 7, '#d7b56b');
    rect(ctx, x + 9, bodyY + 1, 2, 7, '#d7b56b');
    rect(ctx, x + 7, bodyY + 3, 2, 2, '#e7c56f');
  } else if (avatar.outfit === 'outfit_formal') {
    rect(ctx, x + 7, bodyY + 1, 2, 8, '#e4c66f');
    rect(ctx, x + 5, bodyY + 1, 2, 4, '#f7efe1');
    rect(ctx, x + 9, bodyY + 1, 2, 4, '#f7efe1');
  } else {
    rect(ctx, x + 6, bodyY + 2, 3, 1, '#f7efe1');
  }

  // Neck, ears and face.
  rect(ctx, x + 6, floor - 18 + bob, 3, 3, skin);
  rect(ctx, x + 3, headY + 2, 2, 6, skin);
  rect(ctx, x + 11, headY + 2, 2, 6, skin);
  rect(ctx, x + 4, headY, 8, 10, INK);
  rect(ctx, x + 5, headY, 6, 9, skin);
  rect(ctx, x + 5, headY + 1, 2, 2, '#ffffff22');
  rect(ctx, x + 5, headY + 4, 1, 1, INK);
  rect(ctx, x + 10, headY + 4, 1, 1, INK);
  rect(ctx, x + 7, headY + 7, 2, 1, '#713e36');

  // Base hair cap, then distinct silhouettes for each style.
  rect(ctx, x + 3, headY - 2, 10, 4, INK);
  rect(ctx, x + 4, headY - 2, 8, 3, hair);
  if (avatar.hairstyle === 'hair_short') {
    rect(ctx, x + 4, headY - 3, 8, 2, hair);
    rect(ctx, x + 3, headY, 2, 2, hair);
  } else if (avatar.hairstyle === 'hair_curly') {
    rect(ctx, x + 2, headY - 2, 3, 3, hair);
    rect(ctx, x + 5, headY - 4, 3, 3, hair);
    rect(ctx, x + 8, headY - 4, 3, 3, hair);
    rect(ctx, x + 11, headY - 2, 3, 3, hair);
    rect(ctx, x + 2, headY + 1, 2, 4, hair);
    rect(ctx, x + 12, headY + 1, 2, 4, hair);
  } else if (avatar.hairstyle === 'hair_braids') {
    rect(ctx, x + 4, headY - 3, 8, 2, hair);
    rect(ctx, x + 2, headY + 1, 2, 8, hair);
    rect(ctx, x + 12, headY + 1, 2, 8, hair);
    rect(ctx, x + 1, headY + 7, 2, 2, '#d7b56b');
    rect(ctx, x + 13, headY + 7, 2, 2, '#d7b56b');
    rect(ctx, x + 2, headY + 3, 1, 3, '#ffffff33');
    rect(ctx, x + 13, headY + 3, 1, 3, '#ffffff33');
  } else if (avatar.hairstyle === 'hair_locs') {
    rect(ctx, x + 3, headY - 4, 3, 3, hair);
    rect(ctx, x + 7, headY - 5, 3, 4, hair);
    rect(ctx, x + 11, headY - 3, 3, 3, hair);
    rect(ctx, x + 2, headY + 1, 2, 9, hair);
    rect(ctx, x + 12, headY + 1, 2, 9, hair);
  } else if (avatar.hairstyle === 'hair_bun') {
    rect(ctx, x + 5, headY - 4, 6, 3, hair);
    rect(ctx, x + 7, headY - 7, 4, 4, hair);
    rect(ctx, x + 8, headY - 6, 1, 1, '#ffffff33');
    rect(ctx, x + 3, headY + 1, 2, 3, hair);
  }

  // Accessories sit above the hairstyle/face layers.
  if (avatar.accessory === 'accessory_cap') {
    rect(ctx, x + 2, headY - 4, 12, 2, '#c24a12');
    rect(ctx, x + 10, headY - 2, 6, 1, '#c24a12');
  } else if (avatar.accessory === 'accessory_headwrap') {
    rect(ctx, x + 2, headY - 3, 12, 2, '#e5a43a');
    rect(ctx, x + 5, headY - 5, 6, 2, '#f4c84d');
  } else if (avatar.accessory === 'accessory_glasses') {
    rect(ctx, x + 4, headY + 3, 3, 2, INK);
    rect(ctx, x + 9, headY + 3, 3, 2, INK);
    rect(ctx, x + 7, headY + 4, 2, 1, INK);
  } else if (avatar.accessory === 'accessory_earrings') {
    rect(ctx, x + 2, headY + 7, 1, 2, '#f4c84d');
    rect(ctx, x + 13, headY + 7, 1, 2, '#f4c84d');
  }
}
