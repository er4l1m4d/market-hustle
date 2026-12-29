/** Draw the player's small, customizable shopkeeper in the city scene. */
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

function rect(ctx: StageContext, x: number, y: number, w: number, h: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, w, h);
}

/** 14x27 logical-pixel character, anchored by the feet at the street floor. */
export function drawPlayerAvatar(
  ctx: StageContext,
  avatar: SaveAvatar,
  elapsedMs: number,
  reduceMotion: boolean,
): void {
  const x = 38;
  const floor = 282;
  const bob = reduceMotion ? 0 : Math.floor(elapsedMs / 240) % 2;
  const skin = SKIN[avatar.skinTone] ?? '#b8754f';
  const hair = HAIR[avatar.hairColor] ?? '#25202a';
  const outfit = OUTFIT[avatar.outfit] ?? '#39745a';
  const legFrame = reduceMotion ? 0 : Math.floor(elapsedMs / 180) % 2;

  // Feet and legs.
  rect(ctx, x + 2, floor - 5 + bob, 4, 4 + legFrame, '#49332b');
  rect(ctx, x + 8, floor - 5 + bob, 4, 4 + (1 - legFrame), '#49332b');
  rect(ctx, x + 1, floor - 1, 5, 1, '#241a3a');
  rect(ctx, x + 8, floor - 1, 5, 1, '#241a3a');

  // Body, sleeves and hands.
  rect(ctx, x + 2, floor - 16 + bob, 10, 11, outfit);
  rect(ctx, x, floor - 14 + bob, 3, 7, skin);
  rect(ctx, x + 11, floor - 14 + bob, 3, 7, skin);
  rect(ctx, x + 4, floor - 16 + bob, 6, 8, avatar.outfit === 'outfit_market_apron' ? '#d2a66c' : outfit);
  if (avatar.outfit === 'outfit_formal') {
    rect(ctx, x + 6, floor - 16 + bob, 2, 7, '#e4c66f');
  }
  if (avatar.outfit === 'outfit_overalls') {
    rect(ctx, x + 3, floor - 16 + bob, 2, 7, '#d7b56b');
    rect(ctx, x + 9, floor - 16 + bob, 2, 7, '#d7b56b');
  }

  // Head and hair silhouette.
  rect(ctx, x + 3, floor - 25 + bob, 8, 9, skin);
  rect(ctx, x + 2, floor - 27 + bob, 10, 5, hair);
  if (avatar.hairstyle === 'hair_curly' || avatar.hairstyle === 'hair_locs') {
    rect(ctx, x + 1, floor - 25 + bob, 2, 5, hair);
    rect(ctx, x + 11, floor - 25 + bob, 2, 5, hair);
    rect(ctx, x + 4, floor - 28 + bob, 6, 2, hair);
  }
  if (avatar.hairstyle === 'hair_braids' || avatar.hairstyle === 'hair_locs') {
    rect(ctx, x + 2, floor - 23 + bob, 2, 7, hair);
    rect(ctx, x + 10, floor - 23 + bob, 2, 7, hair);
  }
  if (avatar.hairstyle === 'hair_bun') rect(ctx, x + 6, floor - 29 + bob, 4, 3, hair);

  // Face details.
  rect(ctx, x + 5, floor - 21 + bob, 1, 1, '#241a3a');
  rect(ctx, x + 9, floor - 21 + bob, 1, 1, '#241a3a');
  rect(ctx, x + 6, floor - 18 + bob, 3, 1, '#713e36');

  // Accessories remain readable at this scale.
  if (avatar.accessory === 'accessory_cap') {
    rect(ctx, x + 2, floor - 28 + bob, 10, 2, '#c24a12');
    rect(ctx, x + 9, floor - 26 + bob, 5, 1, '#c24a12');
  } else if (avatar.accessory === 'accessory_headwrap') {
    rect(ctx, x + 2, floor - 28 + bob, 10, 2, '#e5a43a');
  } else if (avatar.accessory === 'accessory_glasses') {
    rect(ctx, x + 4, floor - 22 + bob, 3, 2, '#241a3a');
    rect(ctx, x + 8, floor - 22 + bob, 3, 2, '#241a3a');
  } else if (avatar.accessory === 'accessory_earrings') {
    rect(ctx, x + 2, floor - 18 + bob, 1, 2, '#f4c84d');
    rect(ctx, x + 11, floor - 18 + bob, 1, 2, '#f4c84d');
  }
}
