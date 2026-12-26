/**
 * Test harness for the sprite kit: deterministic atlas fixtures, a recording
 * 2D context that captures drawImage source rects, a canvas mock and a
 * ResizeObserver that reports a fixed box size as soon as observe() is called.
 */
import { vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../../art/atlas';

vi.mock('../../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

export const ATLAS_CELL = 32;

export const DEFAULT_MOCK_SIZE = { width: 320, height: 120 } as const;

export function makeAtlas(names: string[]): Atlas {
  const sprites: Record<string, AtlasSprite> = {};
  const list: AtlasSprite[] = names.map((name, index) => {
    const sprite: AtlasSprite = {
      name,
      x: (index % 8) * ATLAS_CELL,
      y: Math.floor(index / 8) * ATLAS_CELL,
      w: ATLAS_CELL,
      h: ATLAS_CELL,
      frames: 1,
      fps: 0,
    };
    sprites[name] = sprite;
    return sprite;
  });
  return {
    image: { sentinel: 'atlas-image' } as unknown as CanvasImageSource,
    sprites,
    json: {
      image: 'test-atlas.png',
      size: [8 * ATLAS_CELL, Math.max(1, Math.ceil(names.length / 8)) * ATLAS_CELL],
      sprites: list,
    },
  };
}

export interface DrawImageCall {
  image: CanvasImageSource;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export interface FillRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string | CanvasGradient | CanvasPattern;
}

export interface ClearRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class RecordingContext {
  imageSmoothingEnabled = true;
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  strokeStyle: string | CanvasGradient | CanvasPattern = '';
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  globalAlpha = 1;
  lineWidth = 1;
  drawImageCalls: DrawImageCall[] = [];
  fillRectCalls: FillRectCall[] = [];
  clearRectCalls: ClearRectCall[] = [];
  transforms: number[][] = [];
  translateCalls: number[][] = [];
  scaleCalls: number[][] = [];
  saveCount = 0;
  restoreCount = 0;

  resetCalls(): void {
    this.drawImageCalls = [];
    this.fillRectCalls = [];
    this.clearRectCalls = [];
    this.transforms = [];
    this.translateCalls = [];
    this.scaleCalls = [];
    this.saveCount = 0;
    this.restoreCount = 0;
  }

  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.transforms.push([a, b, c, d, e, f]);
  }

  save(): void {
    this.saveCount += 1;
  }

  restore(): void {
    this.restoreCount += 1;
  }

  translate(x: number, y: number): void {
    this.translateCalls.push([x, y]);
  }

  scale(x: number, y: number): void {
    this.scaleCalls.push([x, y]);
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.fillRectCalls.push({ x, y, w, h, fillStyle: this.fillStyle });
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    this.clearRectCalls.push({ x, y, w, h });
  }

  drawImage(
    image: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void {
    this.drawImageCalls.push({ image, sx, sy, sw, sh, dx, dy, dw, dh });
  }
}

let contexts = new WeakMap<HTMLCanvasElement, RecordingContext>();
let elementSizes = new WeakMap<Element, { width: number; height: number }>();
let defaultSize: { width: number; height: number } = { ...DEFAULT_MOCK_SIZE };
let getContextSpy: { mockRestore(): void } | null = null;
let installed = false;
let hadResizeObserver = false;
let originalResizeObserver: typeof ResizeObserver | undefined;

export function setMockResizeSize(width: number, height: number): void {
  defaultSize = { width, height };
}

export function setMockElementSize(element: Element, width: number, height: number): void {
  elementSizes.set(element, { width, height });
}

export class MockResizeObserver implements ResizeObserver {
  private readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element): void {
    const size = elementSizes.get(target) ?? defaultSize;
    const entry = {
      target,
      contentRect: {
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: size.width,
        bottom: size.height,
        width: size.width,
        height: size.height,
        toJSON: () => ({}),
      },
      borderBoxSize: [],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    } as unknown as ResizeObserverEntry;
    this.callback([entry], this);
  }

  unobserve(): void {
    // No-op: the mock only reports the initial size.
  }

  disconnect(): void {
    // No-op: the mock never holds subscriptions.
  }
}

export interface InstallCanvasMockOptions {
  /** `'null'` makes getContext('2d') return null (missing-context path). */
  getContext?: 'recording' | 'null';
}

export function installCanvasMock(options: InstallCanvasMockOptions = {}): void {
  cleanupCanvasMock();
  contexts = new WeakMap();
  elementSizes = new WeakMap();
  defaultSize = { ...DEFAULT_MOCK_SIZE };

  const getContextMock = function (
    this: HTMLCanvasElement,
    contextId: string,
  ): RenderingContext | null {
    if (options.getContext === 'null' || contextId !== '2d') return null;
    let ctx = contexts.get(this);
    if (!ctx) {
      ctx = new RecordingContext();
      contexts.set(this, ctx);
    }
    return ctx as unknown as RenderingContext;
  };

  getContextSpy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockImplementation(getContextMock);

  hadResizeObserver = Object.prototype.hasOwnProperty.call(globalThis, 'ResizeObserver');
  originalResizeObserver = globalThis.ResizeObserver;
  globalThis.ResizeObserver = MockResizeObserver;
  installed = true;
}

export function cleanupCanvasMock(): void {
  if (getContextSpy) {
    getContextSpy.mockRestore();
    getContextSpy = null;
  }
  if (installed) {
    if (hadResizeObserver && originalResizeObserver !== undefined) {
      globalThis.ResizeObserver = originalResizeObserver;
    } else {
      delete (globalThis as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
    }
  }
  installed = false;
  hadResizeObserver = false;
  originalResizeObserver = undefined;
  contexts = new WeakMap();
  elementSizes = new WeakMap();
  defaultSize = { ...DEFAULT_MOCK_SIZE };
}

export function recordingContext(canvas: HTMLCanvasElement): RecordingContext {
  const ctx = contexts.get(canvas);
  if (!ctx) throw new Error('No recording context was created for this canvas');
  return ctx;
}

function spriteNameAt(atlas: Atlas, sx: number, sy: number): string | null {
  for (const sprite of Object.values(atlas.sprites)) {
    const width = sprite.w * Math.max(1, sprite.frames);
    if (sx >= sprite.x && sx < sprite.x + width && sy >= sprite.y && sy < sprite.y + sprite.h) {
      return sprite.name;
    }
  }
  return null;
}

/** Map each recorded drawImage source rect back to the atlas sprite containing it. */
export function drawnSprites(canvas: HTMLCanvasElement, atlas: Atlas): string[] {
  const ctx = contexts.get(canvas);
  if (!ctx) return [];
  return ctx.drawImageCalls.map((call) => spriteNameAt(atlas, call.sx, call.sy) ?? 'unknown');
}
