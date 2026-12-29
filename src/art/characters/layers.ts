import type { CharacterDrawState, CharacterLayerRenderer } from './types';
import { CHARACTER_PALETTE, cosmeticColour } from './palette';

const rect = (state: CharacterDrawState, x: number, y: number, w: number, h: number, colour: string) => {
  state.ctx.fillStyle = colour;
  state.ctx.fillRect(x, y, w, h);
};
const skin = (s: CharacterDrawState) => cosmeticColour('skin', s.avatar.skinTone, '#b8754f');
const hair = (s: CharacterDrawState) => cosmeticColour('hair', s.avatar.hairColor, '#25202a');
const outfit = (s: CharacterDrawState) => cosmeticColour('outfit', s.avatar.outfit, '#39745a');

export const drawShadowLayer: CharacterLayerRenderer = (s) => {
  rect(s, s.x + 1, s.floor, 14, 1, CHARACTER_PALETTE.shadow);
};

export const drawBodyLayer: CharacterLayerRenderer = (s) => {
  const { x, floor, bob, avatar, action, frame } = s;
  const bodyY = floor - 16 + bob;
  const clothes = outfit(s);
  const shade = avatar.outfit === 'outfit_overalls' ? '#203e70' : avatar.outfit === 'outfit_casual' ? '#356a8d' : '#28523d';
  const leftLeg = s.phase < 0 ? -1 : s.phase > 0 ? 1 : 0;
  const rightLeg = -leftLeg;
  rect(s, x + 2, floor - 5 + bob + leftLeg, 4, 4, '#49332b');
  rect(s, x + 9, floor - 5 + bob + rightLeg, 4, 4, '#49332b');
  rect(s, x + 2, floor - 5 + bob + leftLeg, 2, 1, '#76503a');
  rect(s, x + 9, floor - 5 + bob + rightLeg, 2, 1, '#76503a');
  rect(s, x + 1, floor - 1, 5, 1, CHARACTER_PALETTE.ink);
  rect(s, x + 8, floor - 1, 6, 1, CHARACTER_PALETTE.ink);
  rect(s, x + 3, bodyY, 9, 11, CHARACTER_PALETTE.ink);
  rect(s, x + 4, bodyY, 7, 10, clothes);
  rect(s, x + 4, bodyY, 1, 7, '#ffffff22');
  rect(s, x + 4, bodyY + 8, 7, 2, shade);
  rect(s, x + 10, bodyY + 2, 1, 5, '#00000018');
  rect(s, x + 2, bodyY + 1, 2, 7, clothes);
  rect(s, x + 11, bodyY + 1, 2, 7, clothes);
  rect(s, x + 1, bodyY + 6, 2, 3, skin(s));
  if (action === 'work' && (frame === 1 || frame === 3)) {
    const reach = frame === 1 ? 1 : -1;
    rect(s, x + 12, bodyY + 1 + reach, 3, 2, skin(s));
    rect(s, x + 14, bodyY - 1 + reach, 2, 3, skin(s));
  } else if (action === 'walk') {
    rect(s, x + 12, bodyY + 5 + s.phase, 2, 3, skin(s));
  } else rect(s, x + 12, bodyY + 6, 2, 3, skin(s));

  if (avatar.outfit === 'outfit_market_apron') {
    rect(s, x + 5, bodyY + 1, 5, 8, '#d2a66c');
    rect(s, x + 6, bodyY + 2, 3, 5, '#39745a');
    rect(s, x + 7, bodyY + 7, 1, 1, '#f4c84d');
  } else if (avatar.outfit === 'outfit_overalls') {
    rect(s, x + 4, bodyY + 1, 2, 7, '#d7b56b');
    rect(s, x + 9, bodyY + 1, 2, 7, '#d7b56b');
    rect(s, x + 7, bodyY + 3, 2, 2, '#e7c56f');
  } else if (avatar.outfit === 'outfit_formal') {
    rect(s, x + 7, bodyY + 1, 2, 8, '#e4c66f');
    rect(s, x + 5, bodyY + 1, 2, 4, '#f7efe1');
    rect(s, x + 9, bodyY + 1, 2, 4, '#f7efe1');
  } else rect(s, x + 6, bodyY + 2, 3, 1, '#f7efe1');
};

export const drawHeadLayer: CharacterLayerRenderer = (s) => {
  const { x, floor, bob } = s;
  const headY = floor - 27 + bob;
  rect(s, x + 6, floor - 18 + bob, 3, 3, skin(s));
  rect(s, x + 3, headY + 2, 2, 6, skin(s));
  rect(s, x + 11, headY + 2, 2, 6, skin(s));
  rect(s, x + 4, headY, 8, 10, CHARACTER_PALETTE.ink);
  rect(s, x + 5, headY, 6, 9, skin(s));
  rect(s, x + 5, headY + 1, 2, 2, '#ffffff30');
  rect(s, x + 10, headY + 2, 1, 4, '#00000018');
  rect(s, x + 5, headY + 4, 1, 1, CHARACTER_PALETTE.ink);
  rect(s, x + 10, headY + 4, 1, 1, CHARACTER_PALETTE.ink);
  rect(s, x + 7, headY + 7, 2, 1, '#713e36');
};

export const drawHairLayer: CharacterLayerRenderer = (s) => {
  const { x, floor, bob, avatar } = s;
  const y = floor - 27 + bob;
  const c = hair(s);
  rect(s, x + 3, y - 2, 10, 4, CHARACTER_PALETTE.ink);
  rect(s, x + 4, y - 2, 8, 3, c);
  rect(s, x + 5, y - 2, 3, 1, '#ffffff24');
  switch (avatar.hairstyle) {
    case 'hair_short':
      rect(s, x + 4, y - 3, 8, 2, c); rect(s, x + 3, y, 2, 2, c); break;
    case 'hair_curly':
      rect(s, x + 2, y - 2, 3, 3, c); rect(s, x + 5, y - 4, 3, 3, c);
      rect(s, x + 8, y - 4, 3, 3, c); rect(s, x + 11, y - 2, 3, 3, c);
      rect(s, x + 2, y + 1, 2, 4, c); rect(s, x + 12, y + 1, 2, 4, c); break;
    case 'hair_braids':
      rect(s, x + 4, y - 3, 8, 2, c); rect(s, x + 2, y + 1, 2, 8, c);
      rect(s, x + 12, y + 1, 2, 8, c); rect(s, x + 1, y + 7, 2, 2, '#d7b56b');
      rect(s, x + 13, y + 7, 2, 2, '#d7b56b'); rect(s, x + 2, y + 3, 1, 3, '#ffffff33');
      rect(s, x + 13, y + 3, 1, 3, '#ffffff33'); break;
    case 'hair_locs':
      rect(s, x + 3, y - 4, 3, 3, c); rect(s, x + 7, y - 5, 3, 4, c);
      rect(s, x + 11, y - 3, 3, 3, c); rect(s, x + 2, y + 1, 2, 9, c);
      rect(s, x + 12, y + 1, 2, 9, c); break;
    case 'hair_bun':
      rect(s, x + 5, y - 4, 6, 3, c); rect(s, x + 7, y - 7, 4, 4, c);
      rect(s, x + 8, y - 6, 1, 1, '#ffffff33'); rect(s, x + 3, y + 1, 2, 3, c); break;
  }
};

export const drawAccessoryLayer: CharacterLayerRenderer = (s) => {
  const { x, floor, bob, avatar } = s;
  const y = floor - 27 + bob;
  if (avatar.accessory === 'accessory_cap') {
    rect(s, x + 2, y - 4, 12, 2, '#c24a12'); rect(s, x + 10, y - 2, 6, 1, '#c24a12');
  } else if (avatar.accessory === 'accessory_headwrap') {
    rect(s, x + 2, y - 3, 12, 2, '#e5a43a'); rect(s, x + 5, y - 5, 6, 2, '#f4c84d');
  } else if (avatar.accessory === 'accessory_glasses') {
    rect(s, x + 4, y + 3, 3, 2, CHARACTER_PALETTE.ink);
    rect(s, x + 9, y + 3, 3, 2, CHARACTER_PALETTE.ink);
    rect(s, x + 7, y + 4, 2, 1, CHARACTER_PALETTE.ink);
  } else if (avatar.accessory === 'accessory_earrings') {
    rect(s, x + 2, y + 7, 1, 2, '#f4c84d'); rect(s, x + 13, y + 7, 1, 2, '#f4c84d');
  }
};
