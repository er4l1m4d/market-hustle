/**
 * ErrorBoundary: catches render errors and offers reload / reset actions.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { ErrorBoundary } from '../ErrorBoundary';
import { clearAtlasHookCache } from '../kit/atlas';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
let drawImageCalls: unknown[][] = [];

function sprite(name: string, x: number, w: number, h: number): AtlasSprite {
  return { name, x, y: 0, w, h, frames: 1, fps: 0 };
}

const ATLAS: Atlas = (() => {
  const sprites: Record<string, AtlasSprite> = {
    panel_9slice: sprite('panel_9slice', 0, 24, 24),
    button_normal: sprite('button_normal', 256, 48, 16),
    button_pressed: sprite('button_pressed', 512, 48, 16),
    button_disabled: sprite('button_disabled', 768, 48, 16),
    button_glow: sprite('button_glow', 1024, 48, 16),
  };
  return {
    image: { width: 2048, height: 64 } as unknown as CanvasImageSource,
    sprites,
    json: { image: 'atlas.png', size: [2048, 64], sprites: Object.values(sprites) },
  };
})();

function ThrowingChild(): never {
  throw new Error('boom');
}

beforeEach(() => {
  clearAtlasHookCache();
  drawImageCalls = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  loadAtlasMock.mockResolvedValue(ATLAS);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    drawImage: (...args: unknown[]) => {
      drawImageCalls.push(args);
    },
    fillRect: () => undefined,
    clearRect: () => undefined,
    setTransform: () => undefined,
    save: () => undefined,
    restore: () => undefined,
  } as unknown as CanvasRenderingContext2D);
  vi.stubGlobal(
    'ResizeObserver',
    class implements ResizeObserver {
      private readonly callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe(): void {
        this.callback(
          [{ contentRect: { width: 320, height: 120 } } as unknown as ResizeObserverEntry],
          this,
        );
      }
      unobserve(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ErrorBoundary', () => {
  it('renders the fallback when a child throws', async () => {
    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>,
    );
    const panel = screen.getByRole('region', { name: 'Error' });
    expect(panel).toHaveClass('sprite-panel');
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
    expect(
      screen.getByText(
        'The game hit an unexpected problem. Reload the page, or reset the local save to start over.',
      ),
    ).toBeTruthy();
    expect(panel.querySelector(':scope > canvas[aria-hidden="true"]')).not.toBeNull();

    const reload = screen.getByRole('button', { name: 'Reload' });
    expect(reload).toHaveClass('sprite-button');
    expect(reload).toHaveAttribute('data-glow', 'true');
    const reset = screen.getByRole('button', { name: 'Reset local save' });
    expect(reset).toHaveClass('sprite-button', 'sprite-button-danger');
    expect(reset).toHaveAttribute('data-variant', 'danger');

    await waitFor(() => {
      expect(reload.querySelector('canvas')).not.toBeNull();
      expect(reset.querySelector('canvas')).not.toBeNull();
      // Each surface actually paints its nine-slice: panel_9slice (x=0),
      // button_normal (x=256, Reset) and button_glow (x=1024, Reload).
      expect(drawImageCalls.length).toBeGreaterThanOrEqual(27);
      const sources = drawImageCalls.map((args) => args[1]);
      expect(sources).toContain(0);
      expect(sources).toContain(256);
      expect(sources).toContain(1024);
    });
  });

  it('calls the injectable reset handler', async () => {
    const onReset = vi.fn();
    render(
      <ErrorBoundary onReset={onReset}>
        <ThrowingChild />
      </ErrorBoundary>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Reset local save' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('calls the injectable reload handler', async () => {
    const onReload = vi.fn();
    render(
      <ErrorBoundary onReload={onReload}>
        <ThrowingChild />
      </ErrorBoundary>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('renders healthy children untouched', () => {
    render(
      <ErrorBoundary>
        <p>All good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('All good')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Something went wrong' })).toBeNull();
  });
});
