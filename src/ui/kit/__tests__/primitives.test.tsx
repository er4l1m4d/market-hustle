import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  cleanupCanvasMock,
  drawnSprites,
  installCanvasMock,
  makeAtlas,
  recordingContext,
} from './helpers';
import type { Atlas } from '../../../art/atlas';
import { loadAtlas } from '../../../art/atlas';
import { SpriteButton } from '../SpriteButton';
import { SpriteIcon } from '../SpriteIcon';
import { SpritePanel } from '../SpritePanel';
import { SpriteSurface, pixelScaleFor } from '../SpriteSurface';
import { SpriteToggle } from '../SpriteToggle';
import { clearAtlasHookCache } from '../atlas';

const loadAtlasMock = vi.mocked(loadAtlas);
const indexCss = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

const COMMON_NAMES = [
  'coin',
  'panel_9slice',
  'button_normal',
  'button_pressed',
  'button_disabled',
  'button_glow',
  'toggle_on',
  'toggle_off',
];

function sizedAtlas(
  overrides: Record<string, { w: number; h: number; frames?: number }> = {},
): Atlas {
  const atlas = makeAtlas(COMMON_NAMES);
  for (const [name, size] of Object.entries(overrides)) {
    const sprite = atlas.sprites[name];
    if (sprite) atlas.sprites[name] = { ...sprite, ...size };
  }
  return atlas;
}

function requireCanvas(root: ParentNode): HTMLCanvasElement {
  const canvas = root.querySelector('canvas');
  if (!canvas) throw new Error('Expected a canvas element');
  return canvas;
}

async function waitForSprite(canvas: HTMLCanvasElement, atlas: Atlas, name: string): Promise<void> {
  await waitFor(() => {
    expect(drawnSprites(canvas, atlas)).toEqual(Array<string>(9).fill(name));
  });
}

beforeEach(() => {
  clearAtlasHookCache();
  installCanvasMock();
  loadAtlasMock.mockReset();
});

afterEach(() => {
  cleanupCanvasMock();
});

describe('pixelScaleFor', () => {
  it('uses 3x for boxes at least 300px wide and 2x below that', () => {
    expect(pixelScaleFor(0)).toBe(2);
    expect(pixelScaleFor(299)).toBe(2);
    expect(pixelScaleFor(300)).toBe(3);
    expect(pixelScaleFor(640)).toBe(3);
  });
});

type SurfaceDraw = (ctx: CanvasRenderingContext2D, size: { width: number; height: number }) => void;

describe('SpriteSurface', () => {
  it('renders at the mocked box size, applies dpr, disables smoothing and draws', () => {
    const dprSpy = vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(2);
    const draw = vi.fn<SurfaceDraw>();
    const { container } = render(<SpriteSurface draw={draw} />);
    const canvas = requireCanvas(container);

    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas).toHaveClass('pointer-events-none');
    expect(canvas).toHaveClass('absolute');
    expect(canvas).toHaveClass('inset-0');
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(240);
    expect(draw).toHaveBeenCalled();

    const ctx = recordingContext(canvas);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(ctx.transforms).toContainEqual([2, 0, 0, 2, 0, 0]);
    expect(draw.mock.calls[0]?.[1]).toEqual({ width: 320, height: 120 });
    dprSpy.mockRestore();
  });

  it('draws nothing when getContext("2d") returns null', () => {
    cleanupCanvasMock();
    installCanvasMock({ getContext: 'null' });
    const draw = vi.fn<SurfaceDraw>();

    render(<SpriteSurface draw={draw} />);

    expect(draw).not.toHaveBeenCalled();
  });

  it('redraws at the new size from the window resize fallback', () => {
    const draw = vi.fn<SurfaceDraw>();
    const { container } = render(<SpriteSurface draw={draw} />);
    const canvas = requireCanvas(container);
    Object.defineProperty(canvas, 'clientWidth', { configurable: true, value: 200 });
    Object.defineProperty(canvas, 'clientHeight', { configurable: true, value: 80 });

    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(80);
    expect(draw).toHaveBeenLastCalledWith(expect.anything(), { width: 200, height: 80 });
  });
});

describe('SpriteIcon', () => {
  it('draws the coin sprite from the common atlas at 2x', async () => {
    const atlas = sizedAtlas({ coin: { w: 16, h: 16 } });
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteIcon name="coin" />);

    await waitFor(() => {
      expect(container.querySelector('canvas')).not.toBeNull();
    });
    const canvas = requireCanvas(container);

    const sprite = atlas.sprites['coin'];
    if (!sprite) throw new Error('coin fixture missing');

    expect(loadAtlasMock).toHaveBeenCalledWith('common');
    expect(canvas).toHaveAttribute('data-sprite', 'coin');
    expect(canvas).toHaveAttribute('data-atlas', 'common');
    expect(canvas.width).toBe(32);
    expect(canvas.height).toBe(32);
    expect(canvas.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(container).toHaveTextContent('');

    await waitFor(() => {
      const ctx = recordingContext(canvas);
      expect(ctx.drawImageCalls).toHaveLength(1);
      expect(ctx.drawImageCalls[0]).toMatchObject({
        image: atlas.image,
        sx: sprite.x,
        sy: sprite.y,
        sw: 16,
        sh: 16,
      });
    });
  });

  it('renders an empty aria-hidden span with no canvas for an unknown sprite', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <>
        <SpriteIcon name="coin" />
        <SpriteIcon name="not_a_sprite" />
      </>,
    );

    await waitFor(() => {
      expect(container.querySelector('canvas')).not.toBeNull();
    });
    await act(async () => {
      await Promise.resolve();
    });

    const wrappers = container.querySelectorAll('span[aria-hidden="true"]');
    expect(wrappers).toHaveLength(2);
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    const missing = wrappers[1];
    expect(missing?.querySelector('canvas')).toBeNull();
    expect(missing?.textContent).toBe('');
    expect(container).toHaveTextContent('');
  });

  it('draws the requested animation frame column', async () => {
    const atlas = makeAtlas(['tap_burst']);
    const sprite = atlas.sprites['tap_burst'];
    if (!sprite) throw new Error('tap_burst fixture missing');
    atlas.sprites['tap_burst'] = { ...sprite, frames: 3 };
    loadAtlasMock.mockResolvedValue(atlas);
    const { container, rerender } = render(<SpriteIcon name="tap_burst" frame={1} scale={3} />);

    await waitFor(() => {
      expect(container.querySelector('canvas')).not.toBeNull();
    });
    const canvas = requireCanvas(container);

    await waitFor(() => {
      expect(recordingContext(canvas).drawImageCalls).toHaveLength(1);
    });
    const call = recordingContext(canvas).drawImageCalls[0];
    expect(call?.sx).toBe(sprite.x + sprite.w);
    expect(call?.sy).toBe(sprite.y);
    expect(canvas.width).toBe(sprite.w * 3);
    expect(canvas.height).toBe(sprite.h * 3);

    // Re-drawing a different frame clears the previous frame first so
    // transparent pixels from frame 1 cannot linger under frame 2.
    const ctx = recordingContext(canvas);
    ctx.resetCalls();
    rerender(<SpriteIcon name="tap_burst" frame={2} scale={3} />);
    await waitFor(() => {
      expect(recordingContext(canvas).drawImageCalls[0]?.sx).toBe(sprite.x + 2 * sprite.w);
    });
    expect(ctx.clearRectCalls.length).toBeGreaterThan(0);
  });

  it('loads a city atlas by name and shares the cached atlas between components', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <>
        <SpriteIcon name="coin" atlas="brightport" />
        <SpriteIcon name="coin" atlas="brightport" />
      </>,
    );

    await waitFor(() => {
      expect(container.querySelectorAll('canvas')).toHaveLength(2);
    });
    expect(loadAtlasMock).toHaveBeenCalledTimes(1);
    expect(loadAtlasMock).toHaveBeenCalledWith('brightport');
    const canvases = container.querySelectorAll('canvas');
    expect(canvases[0]).toHaveAttribute('data-atlas', 'brightport');
    expect(canvases[1]).toHaveAttribute('data-atlas', 'brightport');
  });

  it('stays empty when the atlas fails to load', async () => {
    loadAtlasMock.mockRejectedValue(new Error('offline'));
    const { container } = render(<SpriteIcon name="coin" />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector('canvas')).toBeNull();
    expect(container).toHaveTextContent('');
  });
});

describe('SpritePanel', () => {
  it('renders children above an aria-hidden nine-slice panel canvas', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <SpritePanel>
        <p>Market stall</p>
      </SpritePanel>,
    );

    expect(screen.getByText('Market stall')).toBeVisible();
    expect(screen.getByText('Market stall').closest('canvas')).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();

    const canvas = requireCanvas(container);
    await waitForSprite(canvas, atlas, 'panel_9slice');

    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas).toHaveClass('pointer-events-none');

    const sprite = atlas.sprites['panel_9slice'];
    if (!sprite) throw new Error('panel_9slice fixture missing');
    const ctx = recordingContext(canvas);
    expect(ctx.drawImageCalls).toHaveLength(9);
    expect(ctx.drawImageCalls[0]).toMatchObject({
      image: atlas.image,
      sx: sprite.x,
      sy: sprite.y,
      sw: 5,
      sh: 5,
    });
    expect(ctx.drawImageCalls[8]).toMatchObject({
      image: atlas.image,
      sx: sprite.x + sprite.w - 5,
      sy: sprite.y + sprite.h - 5,
      sw: 5,
      sh: 5,
    });
  });

  it('forwards div props and optional padding', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(
      <SpritePanel padded={false} className="custom-panel" data-testid="panel" aria-label="Panel">
        Content
      </SpritePanel>,
    );
    const panel = screen.getByTestId('panel');
    expect(panel).toHaveAttribute('aria-label', 'Panel');
    expect(panel).toHaveClass('sprite-panel', 'custom-panel');
    expect(panel).not.toHaveClass('p-3');
    expect(container.querySelector('.sprite-panel canvas')).not.toBeNull();
    expect(panel.querySelector('.relative.z-10')).toHaveTextContent('Content');
    await waitFor(() => {
      expect(drawnSprites(requireCanvas(container), atlas)).toHaveLength(9);
    });
  });
});

describe('SpriteButton', () => {
  it('draws button_normal and swaps to button_pressed on pointer down and back on up/leave', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const onPointerDown = vi.fn();
    const { container } = render(
      <SpriteButton onPointerDown={onPointerDown}>Buy</SpriteButton>,
    );
    const button = screen.getByRole('button', { name: 'Buy' });
    const canvas = requireCanvas(container);
    await waitForSprite(canvas, atlas, 'button_normal');
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-variant', 'default');

    const ctx = recordingContext(canvas);
    ctx.resetCalls();
    fireEvent.pointerDown(button);
    await waitForSprite(canvas, atlas, 'button_pressed');
    expect(onPointerDown).toHaveBeenCalledTimes(1);
    expect(button).toHaveAttribute('data-pressed', 'true');

    ctx.resetCalls();
    fireEvent.pointerUp(button);
    await waitForSprite(canvas, atlas, 'button_normal');

    ctx.resetCalls();
    fireEvent.pointerDown(button);
    await waitForSprite(canvas, atlas, 'button_pressed');
    ctx.resetCalls();
    fireEvent.pointerLeave(button);
    await waitForSprite(canvas, atlas, 'button_normal');
  });

  it('tracks keyboard press on Space and Enter', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteButton>Tap</SpriteButton>);
    const button = screen.getByRole('button', { name: 'Tap' });
    const canvas = requireCanvas(container);
    await waitForSprite(canvas, atlas, 'button_normal');

    const ctx = recordingContext(canvas);
    ctx.resetCalls();
    fireEvent.keyDown(button, { key: ' ' });
    await waitForSprite(canvas, atlas, 'button_pressed');
    ctx.resetCalls();
    fireEvent.keyUp(button, { key: ' ' });
    await waitForSprite(canvas, atlas, 'button_normal');

    ctx.resetCalls();
    fireEvent.keyDown(button, { key: 'Enter' });
    await waitForSprite(canvas, atlas, 'button_pressed');
    ctx.resetCalls();
    fireEvent.blur(button);
    await waitForSprite(canvas, atlas, 'button_normal');
  });

  it('draws button_glow when glow is set', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const { container } = render(<SpriteButton glow>Go</SpriteButton>);
    const canvas = requireCanvas(container);
    await waitForSprite(canvas, atlas, 'button_glow');
    expect(screen.getByRole('button', { name: 'Go' })).toHaveAttribute('data-glow', 'true');
  });

  it('draws button_disabled and suppresses clicks when disabled', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const onClick = vi.fn();
    const { container } = render(
      <SpriteButton disabled onClick={onClick}>
        Locked
      </SpriteButton>,
    );
    const button = screen.getByRole('button', { name: 'Locked' });
    const canvas = requireCanvas(container);
    await waitForSprite(canvas, atlas, 'button_disabled');
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();

    fireEvent.pointerDown(button);
    expect(button).toHaveAttribute('data-pressed', 'false');
    expect(drawnSprites(canvas, atlas)).toEqual(Array<string>(9).fill('button_disabled'));
  });

  it('forwards aria-label, type="submit" and onClick', () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    const onClick = vi.fn();
    render(
      <SpriteButton aria-label="Confirm purchase" type="submit" onClick={onClick}>
        Buy
      </SpriteButton>,
    );
    const button = screen.getByRole('button', { name: 'Confirm purchase' });
    expect(button).toHaveAttribute('type', 'submit');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('applies size, fullWidth and variant classes and mirrors variant as data-variant', async () => {
    const atlas = sizedAtlas();
    loadAtlasMock.mockResolvedValue(atlas);
    render(
      <SpriteButton size="lg" fullWidth variant="danger">
        New Game
      </SpriteButton>,
    );
    const button = screen.getByRole('button', { name: 'New Game' });
    await waitFor(() => {
      expect(button.querySelector('canvas')).not.toBeNull();
    });
    expect(button).toHaveAttribute('data-variant', 'danger');
    expect(button).toHaveClass('sprite-button', 'sprite-button-danger', 'w-full', 'text-lg');
  });

  it('keeps the sprite-button class and focus-visible outline rule in CSS', () => {
    loadAtlasMock.mockResolvedValue(sizedAtlas());
    const { container } = render(<SpriteButton>Focus</SpriteButton>);
    const button = requireCanvas(container).closest('button');
    expect(button).not.toBeNull();
    expect(button).toHaveClass('sprite-button');
    expect(indexCss).toContain('.sprite-button:focus-visible');
    expect(indexCss).toContain('--sprite-cream: #f7efe1;');
  });
});

describe('SpriteToggle', () => {
  it('renders a switch with label text inside and calls onChange on click', async () => {
    const atlas = sizedAtlas({
      toggle_on: { w: 24, h: 16 },
      toggle_off: { w: 24, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const onChange = vi.fn();
    render(<SpriteToggle checked label="Music" onChange={onChange} />);

    const toggle = screen.getByRole('switch', { name: 'Music' });
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveClass('min-h-[44px]');
    expect(within(toggle).getByText('Music')).toBeInTheDocument();

    await waitFor(() => {
      expect(toggle.querySelector('canvas')).not.toBeNull();
    });
    const canvas = requireCanvas(toggle);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toEqual(['toggle_on']);
    });
    expect(canvas.width).toBe(48);
    expect(canvas.height).toBe(32);

    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('mirrors unchecked state and draws toggle_off', async () => {
    const atlas = sizedAtlas({
      toggle_on: { w: 24, h: 16 },
      toggle_off: { w: 24, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const onChange = vi.fn();
    render(<SpriteToggle checked={false} label="Reduce motion" onChange={onChange} />);

    const toggle = screen.getByRole('switch', { name: 'Reduce motion' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await waitFor(() => {
      expect(toggle.querySelector('canvas')).not.toBeNull();
    });
    const canvas = requireCanvas(toggle);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toEqual(['toggle_off']);
    });

    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('redraws the toggle sprite when checked flips', async () => {
    const atlas = sizedAtlas({
      toggle_on: { w: 24, h: 16 },
      toggle_off: { w: 24, h: 16 },
    });
    loadAtlasMock.mockResolvedValue(atlas);
    const onChange = vi.fn();
    const { rerender } = render(
      <SpriteToggle checked={false} label="Sound effects" onChange={onChange} />,
    );
    const toggle = screen.getByRole('switch', { name: 'Sound effects' });
    await waitFor(() => {
      expect(toggle.querySelector('canvas')).not.toBeNull();
    });
    const canvas = requireCanvas(toggle);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toEqual(['toggle_off']);
    });

    const ctx = recordingContext(canvas);
    ctx.resetCalls();
    rerender(<SpriteToggle checked label="Sound effects" onChange={onChange} />);
    await waitFor(() => {
      expect(drawnSprites(canvas, atlas)).toEqual(['toggle_on']);
    });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(canvas).toHaveAttribute('data-sprite', 'toggle_on');
  });
});
