import { describe, expect, it } from 'vitest';
import { DEFAULT_AVATAR } from '../../game/avatar';
import type { SaveAvatar } from '../../game/types';
import { drawPlayerAvatar } from '../playerAvatar';

function recordingContext() {
  const fills: { x: number; y: number; w: number; h: number; colour: string }[] = [];
  let fillStyle = '#000';
  const ctx = {
    get fillStyle() { return fillStyle; },
    set fillStyle(value: string | CanvasGradient | CanvasPattern) { fillStyle = String(value); },
    fillRect(x: number, y: number, w: number, h: number) {
      fills.push({ x, y, w, h, colour: fillStyle });
    },
    imageSmoothingEnabled: false,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    globalAlpha: 1,
    drawImage() { throw new Error('avatar renderer should not need an atlas'); },
  };
  return { ctx, fills };
}

describe('drawPlayerAvatar', () => {
  it('draws a compact pixel shopkeeper using the selected cosmetic palette', () => {
    const { ctx, fills } = recordingContext();
    const avatar: SaveAvatar = {
      ...DEFAULT_AVATAR,
      skinTone: 'skin_06',
      hairColor: 'hair_copper',
      outfit: 'outfit_overalls',
      accessory: 'accessory_glasses',
    };

    drawPlayerAvatar(ctx, avatar, 0, true);

    expect(fills.length).toBeGreaterThan(20);
    expect(fills.some((fill) => fill.colour === '#45291f')).toBe(true);
    expect(fills.some((fill) => fill.colour === '#b65332')).toBe(true);
    expect(fills.some((fill) => fill.colour === '#315a91')).toBe(true);
    expect(fills.some((fill) => fill.colour === '#241a3a')).toBe(true);
    expect(fills.every((fill) => Number.isInteger(fill.x) && Number.isInteger(fill.y))).toBe(true);
  });

  it('gives each hairstyle a distinct pixel silhouette', () => {
    const short = recordingContext();
    const curly = recordingContext();
    const braids = recordingContext();
    drawPlayerAvatar(short.ctx, DEFAULT_AVATAR, 0, true);
    drawPlayerAvatar(curly.ctx, { ...DEFAULT_AVATAR, hairstyle: 'hair_curly' }, 0, true);
    drawPlayerAvatar(braids.ctx, { ...DEFAULT_AVATAR, hairstyle: 'hair_braids' }, 0, true);
    expect(curly.fills).not.toEqual(short.fills);
    expect(braids.fills).not.toEqual(short.fills);
    expect(braids.fills).not.toEqual(curly.fills);
  });

  it('adds a hand movement when the player is working after a tap', () => {
    const idle = recordingContext();
    const working = recordingContext();
    drawPlayerAvatar(idle.ctx, DEFAULT_AVATAR, 90, false, 'idle');
    drawPlayerAvatar(working.ctx, DEFAULT_AVATAR, 90, false, 'work');
    expect(working.fills).not.toEqual(idle.fills);
  });

  it('keeps the drawing stable when reduced motion is enabled', () => {
    const first = recordingContext();
    const second = recordingContext();
    drawPlayerAvatar(first.ctx, DEFAULT_AVATAR, 0, true);
    drawPlayerAvatar(second.ctx, DEFAULT_AVATAR, 12_000, true);
    expect(second.fills).toEqual(first.fills);
  });
});
