import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { PixelText } from '../PixelText';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);

function sprite(name: string, x: number): AtlasSprite {
  return { name, x, y: 0, w: 5, h: 7, frames: 1, fps: 0 };
}

const FONT_SPRITES = ['font_A', 'font_B', 'font_H', 'font_I'].map((name, index) => sprite(name, index * 10));

const ATLAS: Atlas = {
  image: { width: 100, height: 100 } as unknown as CanvasImageSource,
  sprites: Object.fromEntries(FONT_SPRITES.map((entry) => [entry.name, entry])),
  json: { image: 'common.png', size: [100, 100], sprites: FONT_SPRITES },
};

function textContext() {
  const drawnSourceX: number[] = [];
  const fills: string[] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    drawImage: (_image: CanvasImageSource, sx: number): void => {
      drawnSourceX.push(sx);
    },
    fillRect: (): void => {
      fills.push(ctx.fillStyle);
    },
  };
  return { ctx, drawnSourceX, fills };
}

async function findCanvas(): Promise<HTMLCanvasElement> {
  let canvas: HTMLCanvasElement | null = null;
  await waitFor(() => {
    canvas = document.querySelector('canvas');
    expect(canvas).not.toBeNull();
  });
  return canvas as unknown as HTMLCanvasElement;
}

describe('PixelText', () => {
  it('renders real text with an accessible label while the atlas loads', () => {
    loadAtlasMock.mockReturnValue(new Promise<Atlas>(() => {}));
    render(<PixelText text="Loading" size={1} />);
    const fallback = screen.getByRole('img', { name: 'Loading' });
    expect(fallback.tagName).toBe('SPAN');
    expect(fallback).toHaveTextContent('Loading');
  });

  it('renders an accessible canvas sized to the text once loaded', async () => {
    loadAtlasMock.mockResolvedValue(ATLAS);
    const { ctx } = textContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    render(<PixelText text="AB" size={2} label="Alphabet" />);
    const canvas = await findCanvas();
    expect(canvas).toHaveAttribute('role', 'img');
    expect(canvas).toHaveAttribute('aria-label', 'Alphabet');
    expect(canvas.width).toBe(2 * 6 * 2);
    expect(canvas.height).toBe(8 * 2);
  });

  it('falls back to real text when the atlas fails to load', async () => {
    loadAtlasMock.mockRejectedValue(new Error('offline'));
    render(<PixelText text="Offline" size={1} className="pixel" />);
    const fallback = await screen.findByText('Offline');
    expect(fallback.tagName).toBe('SPAN');
    expect(fallback).toHaveAttribute('role', 'img');
    expect(fallback).toHaveAttribute('aria-label', 'Offline');
    expect(fallback).toHaveClass('pixel');
  });

  it('uppercases glyphs and renders unknown characters as blank space', async () => {
    loadAtlasMock.mockResolvedValue(ATLAS);
    const { ctx, drawnSourceX } = textContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );

    render(<PixelText text="hi@" size={1} />);
    await findCanvas();

    // font_H is at x=20, font_I at x=30; '@' maps to a space and draws nothing.
    expect(drawnSourceX).toEqual([20, 30]);
  });

  it('applies the requested tint to every glyph cell', async () => {
    loadAtlasMock.mockResolvedValue(ATLAS);
    const { ctx, fills } = textContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );

    render(<PixelText text="a" color="gold" size={1} />);
    await findCanvas();
    expect(fills).toHaveLength(1);
    expect(fills[0]).not.toBe('');
  });
});
