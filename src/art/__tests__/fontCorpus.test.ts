import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { Atlas, AtlasSprite } from '../atlas';
import { loadAtlas } from '../atlas';
import { drawPixelText } from '../cityStage';
import { PixelText } from '../../ui/PixelText';

vi.mock('../atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);

/** Every glyph the font supports plus lowercase letters to exercise normalization. */
const CORPUS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:+-?!'" + 'abcdefghijklmnopqrstuvwxyz';

interface AtlasJson {
  image: string;
  size: [number, number];
  sprites: AtlasSprite[];
}

function loadCommonAtlas(): Atlas {
  const raw = readFileSync(resolve(process.cwd(), 'public/art/common.json'), 'utf8');
  const json = JSON.parse(raw) as AtlasJson;
  const sprites: Record<string, AtlasSprite> = {};
  for (const sprite of json.sprites) sprites[sprite.name] = sprite;
  return {
    image: { sentinel: 'common-atlas-image' } as unknown as CanvasImageSource,
    sprites,
    json,
  };
}

const ATLAS = loadCommonAtlas();

class RecordingContext {
  imageSmoothingEnabled = true;
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  drawImageCalls: { image: CanvasImageSource; sx: number; sy: number; sw: number; sh: number }[] = [];

  drawImage(image: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): void {
    this.drawImageCalls.push({ image, sx, sy, sw, sh });
  }

  fillRect(): void {
    // Tint pass over the glyph; no geometry needed for the corpus assertions.
  }

  save(): void {
    // Not used by drawPixelText.
  }

  restore(): void {
    // Not used by drawPixelText.
  }
}

function drawnGlyphNames(ctx: RecordingContext): string[] {
  const byPosition = new Map<string, string>();
  for (const sprite of Object.values(ATLAS.sprites)) {
    byPosition.set(`${String(sprite.x)},${String(sprite.y)}`, sprite.name);
  }
  return ctx.drawImageCalls.map((call) => {
    const name = byPosition.get(`${String(call.sx)},${String(call.sy)}`);
    if (name === undefined) {
      throw new Error(`Unknown glyph source rect at (${String(call.sx)}, ${String(call.sy)})`);
    }
    return name;
  });
}

function fontNames(): string[] {
  return Object.keys(ATLAS.sprites)
    .filter((name) => name.startsWith('font_'))
    .sort();
}

let recording: RecordingContext;

beforeEach(() => {
  recording = new RecordingContext();
  // Vitest restores spies after each test (restoreMocks: true).
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    recording as unknown as CanvasRenderingContext2D,
  );
  loadAtlasMock.mockReset();
  loadAtlasMock.mockResolvedValue(ATLAS);
});

describe('pixel font corpus', () => {
  it('drawPixelText draws every font_* glyph in the atlas for the corpus', () => {
    expect(fontNames()).toHaveLength(44);
    recording.drawImageCalls = [];

    drawPixelText(recording as unknown as CanvasRenderingContext2D, ATLAS, CORPUS, { size: 1 });

    const drawn = new Set(drawnGlyphNames(recording));
    expect([...drawn].sort()).toEqual(fontNames());
    // Every valid character in the corpus produced a glyph draw (no unknown glyphs).
    expect(recording.drawImageCalls).toHaveLength(CORPUS.length);
  });

  it('normalizes lowercase letters to the matching uppercase glyph', () => {
    recording.drawImageCalls = [];
    drawPixelText(recording as unknown as CanvasRenderingContext2D, ATLAS, 'a', { size: 1 });
    expect(drawnGlyphNames(recording)).toEqual(['font_A']);
  });

  it('PixelText mounts the canvas and draws the same complete glyph set', async () => {
    render(createElement(PixelText, { text: CORPUS, size: 1 }));

    // The loading span carries the same role/name; wait for the canvas form.
    await waitFor(() => {
      expect(screen.getByRole('img', { name: CORPUS })).toBeInstanceOf(HTMLCanvasElement);
    });
    const canvas = screen.getByRole<HTMLCanvasElement>('img', { name: CORPUS });
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect(canvas.width).toBe(CORPUS.length * 6);
    expect(canvas.height).toBe(8);

    await waitFor(() => {
      expect(recording.drawImageCalls.length).toBe(CORPUS.length);
    });
    const drawn = new Set(drawnGlyphNames(recording));
    expect([...drawn].sort()).toEqual(fontNames());
    expect(loadAtlasMock).toHaveBeenCalledWith('common');
  });
});
