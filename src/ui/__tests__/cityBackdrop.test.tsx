/**
 * Full-viewport CityBackdrop: viewport-sized pixelated canvas, city-atlas
 * loading, main/sprint modes, relocation switching, taps, the single rAF loop
 * (hidden, reduced-motion and Sprint pause rules), flash/banner/wipe events and
 * the readable load-failure fallback.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite, CustomersMeta } from '../../art/atlas';
import { loadAtlas, loadCustomersMeta } from '../../art/atlas';
import { drawBackdrop, fitBackdrop, type CityStageInput } from '../../art/cityStage';
import { CITY_DEFS } from '../../game/config';
import { createTestStore, makeSave, renderWithStore } from '../../test/fixtures';
import { CityBackdrop } from '../CityBackdrop';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

vi.mock('../../art/cityStage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/cityStage')>();
  return { ...actual, drawBackdrop: vi.fn(actual.drawBackdrop) };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const loadCustomersMetaMock = vi.mocked(loadCustomersMeta);
const drawBackdropMock = vi.mocked(drawBackdrop);

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const RELOCATION_TARGET = 20_000_000_000;

const CITY_BG_NAMES = ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground'] as const;

function sprite(name: string, w = 8, h = 8, frames = 1, fps = 0): AtlasSprite {
  return { name, x: 0, y: 0, w, h, frames, fps };
}

function buildAtlas(names: string[]): Atlas {
  const sprites: Record<string, AtlasSprite> = {};
  for (const name of names) sprites[name] = sprite(name);
  return {
    image: { width: 256, height: 256 } as unknown as CanvasImageSource,
    sprites,
    json: { image: 'atlas.png', size: [256, 256], sprites: Object.values(sprites) },
  };
}

const COMMON_ATLAS: Atlas = (() => {
  const names = [
    ...CITY_BG_NAMES,
    'tap_burst',
    'banner_welcome',
    'city_wipe',
    'coin',
    'cust_van',
    'cust_bubble',
    ...['a', 'b', 'c'].flatMap((look) => [`cust_${look}_walk`, `cust_${look}_stand`]),
    'item_drink',
  ];
  const atlas = buildAtlas(names);
  // Common-atlas background decoys must never be the ones the backdrop draws.
  for (const layer of CITY_BG_NAMES) atlas.sprites[layer] = sprite(layer, 180, 320);
  atlas.sprites['tap_burst'] = sprite('tap_burst', 8, 8, 2, 6);
  atlas.sprites['banner_welcome'] = sprite('banner_welcome', 64, 16);
  atlas.sprites['city_wipe'] = sprite('city_wipe', 180, 320, 6, 10);
  return atlas;
})();

function buildCityAtlas(city: (typeof CITY_DEFS)[number]): Atlas {
  const names: string[] = [
    ...CITY_BG_NAMES,
    ...city.businessIds.flatMap((id) => [
      `${id}_idle`,
      `${id}_flash`,
      `${id}_locked`,
      `${id}_icon`,
    ]),
  ];
  const atlas = buildAtlas(names);
  for (const layer of CITY_BG_NAMES) atlas.sprites[layer] = sprite(layer, 180, 320);
  for (const id of city.businessIds) {
    atlas.sprites[`${id}_idle`] = sprite(`${id}_idle`, 64, 64, 2, 2);
    atlas.sprites[`${id}_flash`] = sprite(`${id}_flash`, 64, 64);
    atlas.sprites[`${id}_locked`] = sprite(`${id}_locked`, 64, 64);
    atlas.sprites[`${id}_icon`] = sprite(`${id}_icon`, 16, 16);
  }
  return atlas;
}

const CITY_ATLASES: Record<string, Atlas> = Object.fromEntries(
  CITY_DEFS.map((city) => [city.atlasKey, buildCityAtlas(city)]),
);

function cityAtlas(key: string): Atlas {
  const atlas = CITY_ATLASES[key];
  if (atlas === undefined) throw new Error(`Unknown atlas: ${key}`);
  return atlas;
}

const META: CustomersMeta = {
  fps: 10,
  phases_in_frames: { walk_in: 10, order: 10, receive: 10, pay: 10, walk_out: 10 },
  crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
  stagger_frames: 5,
  floor_y: 280,
  slots_x: { person: [20, 60, 100], van: [30, 70, 110] },
  businesses: Object.fromEntries(
    CITY_DEFS.flatMap((city) =>
      city.businessIds.map((id) => [
        id,
        { type: 'person' as const, looks: ['a', 'b', 'c'], item: 'drink' },
      ]),
    ),
  ),
};

interface FakeContext {
  ctx: CanvasRenderingContext2D;
  drawImageCalls: unknown[][];
  setTransformCalls: unknown[][];
}

function makeFakeContext(): FakeContext {
  const drawImageCalls: unknown[][] = [];
  const setTransformCalls: unknown[][] = [];
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    drawImage: (...args: unknown[]): void => {
      drawImageCalls.push(args);
    },
    fillRect: (): void => undefined,
    setTransform: (...args: unknown[]): void => {
      setTransformCalls.push(args);
    },
    clearRect: (): void => undefined,
    save: (): void => undefined,
    restore: (): void => undefined,
    translate: (): void => undefined,
    scale: (): void => undefined,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawImageCalls, setTransformCalls };
}

let fakeCtx: FakeContext;
let rafPending: Map<number, FrameRequestCallback>;
let rafSeq = 0;
let rafCallCount = 0;
let cancelCallCount = 0;

function runFrame(timestamp: number): void {
  const callbacks = [...rafPending.values()];
  rafPending.clear();
  for (const cb of callbacks) cb(timestamp);
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

function setWindowNumber(
  key: 'innerWidth' | 'innerHeight' | 'devicePixelRatio',
  value: number,
): void {
  Object.defineProperty(window, key, { configurable: true, writable: true, value });
}

function setViewport(width: number, height: number): void {
  setWindowNumber('innerWidth', width);
  setWindowNumber('innerHeight', height);
}

function setDpr(value: number): void {
  setWindowNumber('devicePixelRatio', value);
}

const ORIGINAL_VIEWPORT = { width: window.innerWidth, height: window.innerHeight };
const ORIGINAL_DPR = window.devicePixelRatio;

function callAt(index: number) {
  const call = drawBackdropMock.mock.calls[index];
  if (call === undefined) throw new Error(`drawBackdrop call ${String(index)} is missing`);
  return call;
}

function latestCall() {
  const call = drawBackdropMock.mock.calls.at(-1);
  if (call === undefined) throw new Error('drawBackdrop has not been called');
  return call;
}

function latestInput(): CityStageInput {
  return latestCall()[1];
}

beforeEach(() => {
  setViewport(ORIGINAL_VIEWPORT.width, ORIGINAL_VIEWPORT.height);
  setDpr(ORIGINAL_DPR);
  fakeCtx = makeFakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx.ctx);
  rafPending = new Map();
  rafSeq = 0;
  rafCallCount = 0;
  cancelCallCount = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    rafCallCount += 1;
    rafSeq += 1;
    rafPending.set(rafSeq, cb);
    return rafSeq;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    cancelCallCount += 1;
    rafPending.delete(id);
  });
  setVisibility('visible');
  loadAtlasMock.mockImplementation((name: string) => {
    if (name === 'common') return Promise.resolve(COMMON_ATLAS);
    const atlas = CITY_ATLASES[name];
    if (atlas === undefined) return Promise.reject(new Error(`unknown atlas ${name}`));
    return Promise.resolve(atlas);
  });
  loadCustomersMetaMock.mockResolvedValue(META);
  drawBackdropMock.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setVisibility('visible');
  setViewport(ORIGINAL_VIEWPORT.width, ORIGINAL_VIEWPORT.height);
  setDpr(ORIGINAL_DPR);
});

describe('CityBackdrop main mode', () => {
  it('renders a viewport-sized pixelated canvas, draws from the city atlas and follows resizes', async () => {
    setViewport(390, 844);
    setDpr(2);
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { levels: [3, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    const canvas = await screen.findByRole('img', {
      name: 'Brightport market: Street Stand level 3',
    });
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect(screen.getByTestId('stage-container')).toBe(canvas);
    expect(canvas).toHaveClass('city-backdrop', 'pixelated', 'fixed', 'inset-0', 'z-0');
    const stage = canvas as HTMLCanvasElement;
    expect(stage.style.imageRendering).toBe('pixelated');
    expect(stage.width).toBe(Math.round(390 * 2));
    expect(stage.height).toBe(Math.round(844 * 2));

    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(16);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(1);
    const [ctxArg, input, layout] = callAt(0);
    expect(ctxArg).toBe(fakeCtx.ctx);
    expect(layout).toEqual(fitBackdrop(390, 844));
    expect(input.common).toBe(COMMON_ATLAS);
    expect(input.city).toBe(cityAtlas('brightport'));
    expect(input.cityIndex).toBe(0);
    expect(input.heroTier).toBe(0);
    expect(input.heroOwned).toBe(true);
    expect(fakeCtx.setTransformCalls).toContainEqual([2, 0, 0, 2, 0, 0]);
    expect(fakeCtx.drawImageCalls.some((args) => args[0] === cityAtlas('brightport').image)).toBe(
      true,
    );

    // Resize to desktop: backing store, drawing resolution and layout follow.
    act(() => {
      setViewport(1280, 800);
      window.dispatchEvent(new Event('resize'));
    });
    expect(stage.width).toBe(Math.round(1280 * 2));
    expect(stage.height).toBe(Math.round(800 * 2));
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(32);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(2);
    const [, resizedInput, resizedLayout] = callAt(1);
    expect(resizedLayout).toEqual(fitBackdrop(1280, 800));
    expect(resizedInput.city).toBe(cityAtlas('brightport'));
    handle.store.dispose();
  });

  it('uses Sprint round levels and label in sprint mode, and main levels in main mode', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { levels: [4, 0, 0, 0, 0, 0] } }),
    });

    // Main mode before the run: label and input come from the persistent save.
    const mainView = renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: 'Brightport market: Street Stand level 4' });
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(16);
    });
    expect(latestInput().heroOwned).toBe(true);
    expect(latestInput().heroTier).toBe(0);
    mainView.unmount();

    // Sprint mode while the run is playing: round levels drive the hero.
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
      handle.store.buySprint(0, 1);
    });
    renderWithStore(<CityBackdrop mode="sprint" />, handle.store);
    await screen.findByRole('img', {
      name: 'Brightport Sprint market: Street Stand level 1 (temporary Sprint store)',
    });
    await waitFor(() => { expect(drawBackdropMock.mock.calls.length).toBeGreaterThan(0); });
    // Playing Sprints pause the loop, so the hero information comes from the
    // static frame and the label rather than from a rAF tick.
    expect(rafPending.size).toBe(0);
    expect(latestInput().heroOwned).toBe(true);
    expect(latestInput().heroTier).toBe(0);
    handle.store.dispose();
  });

  it('loads the new city atlas after relocation while reusing common and customers', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(16);
    });
    expect(latestInput().city).toBe(cityAtlas('brightport'));
    expect(loadAtlasMock.mock.calls.filter(([name]) => name === 'common')).toHaveLength(1);
    expect(loadCustomersMetaMock).toHaveBeenCalledTimes(1);

    act(() => {
      handle.store.openRelocation();
      handle.store.confirmRelocation();
    });
    await waitFor(() => { expect(loadAtlasMock).toHaveBeenCalledWith('amberfield'); });
    await waitFor(() => {
      expect(screen.getByRole('img', { name: /Amberfield market:/ })).toBeTruthy();
    });

    // Run frames until the redraw picks up the newly loaded atlas.
    let switched = false;
    for (let attempt = 0; attempt < 20 && !switched; attempt += 1) {
      await act(async () => {
        await Promise.resolve();
        if (rafPending.size > 0) runFrame(1000 + attempt * 16);
      });
      switched = latestInput().city === cityAtlas('amberfield');
    }
    expect(switched).toBe(true);
    expect(latestInput().cityIndex).toBe(1);
    expect(latestInput().sim.businessId).toBe('fruit_cart');
    expect(loadAtlasMock.mock.calls.filter(([name]) => name === 'common')).toHaveLength(1);
    expect(loadCustomersMetaMock).toHaveBeenCalledTimes(1);
    handle.store.dispose();
  });

  it('ignores pointerdowns on UI layered above the canvas and taps the scene on the canvas', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const tapMainSpy = vi.spyOn(handle.store, 'tapMain');
    const view = renderWithStore(
      <>
        <CityBackdrop />
        <div data-testid="ui-panel">
          <button type="button">Panel action</button>
        </div>
      </>,
      handle.store,
    );
    const canvas = await screen.findByRole('img', { name: /Brightport market:/ });
    fireEvent.pointerDown(screen.getByTestId('ui-panel'));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Panel action' }));
    expect(tapMainSpy).not.toHaveBeenCalled();
    fireEvent.pointerDown(canvas);
    expect(tapMainSpy).toHaveBeenCalledTimes(1);
    expect(tapMainSpy).toHaveBeenCalledWith(undefined, 'stage');
    view.unmount();
    handle.store.dispose();
  });
});

describe('CityBackdrop sprint taps and loop', () => {
  it('calls tapSprint on canvas pointerdown in sprint mode', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    const tapSprintSpy = vi.spyOn(handle.store, 'tapSprint');
    const tapMainSpy = vi.spyOn(handle.store, 'tapMain');
    renderWithStore(<CityBackdrop mode="sprint" />, handle.store);
    const canvas = await screen.findByRole('img', { name: /Sprint market/ });
    fireEvent.pointerDown(canvas);
    expect(tapSprintSpy).toHaveBeenCalledTimes(1);
    expect(tapMainSpy).not.toHaveBeenCalled();
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    handle.store.dispose();
  });

  it('schedules one rAF chain, pauses while hidden and resumes when visible', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    expect(drawBackdropMock).not.toHaveBeenCalled();

    act(() => {
      runFrame(16);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(1);
    expect(rafPending.size).toBe(1);
    act(() => {
      runFrame(32);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(2);
    expect(rafPending.size).toBe(1);

    const callsBeforeHide = drawBackdropMock.mock.calls.length;
    setVisibility('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rafPending.size).toBe(0);
    expect(cancelCallCount).toBeGreaterThan(0);
    // No pending callback means nothing draws while hidden.
    act(() => {
      runFrame(48);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(callsBeforeHide);

    const rAFBeforeVisible = rafCallCount;
    setVisibility('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rafPending.size).toBe(1);
    expect(rafCallCount).toBeGreaterThan(rAFBeforeVisible);
    act(() => {
      runFrame(64);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(callsBeforeHide + 1);
    expect(rafPending.size).toBe(1);
    handle.store.dispose();
  });

  it('pauses the loop when the store runtime is not visible and resumes when visible', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(rafPending.size).toBe(1); });

    act(() => {
      handle.store.handleVisibilityChange(false, NOW);
    });
    expect(handle.store.getSnapshot().runtime.visible).toBe(false);
    expect(rafPending.size).toBe(0);

    act(() => {
      handle.store.handleVisibilityChange(true, NOW + 1000);
    });
    expect(rafPending.size).toBe(1);
    act(() => {
      runFrame(100);
    });
    expect(drawBackdropMock).toHaveBeenCalledTimes(1);
    handle.store.dispose();
  });

  it('does not schedule rAF while a Sprint round is playing and starts once it leaves playing', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    renderWithStore(<CityBackdrop mode="sprint" />, handle.store);
    await screen.findByRole('img', { name: /Sprint market:/ });
    // Playing Sprints get one static frame and no animation loop.
    await waitFor(() => { expect(drawBackdropMock).toHaveBeenCalledTimes(1); });
    expect(rafPending.size).toBe(0);
    expect(rafCallCount).toBe(0);

    act(() => {
      handle.store.sprintPause();
    });
    expect(rafPending.size).toBe(1);
    expect(rafCallCount).toBe(1);
    act(() => {
      runFrame(100);
    });
    expect(drawBackdropMock.mock.calls.length).toBeGreaterThan(1);
    expect(rafPending.size).toBe(1);
    handle.store.dispose();
  });
});

describe('CityBackdrop reduced motion and event effects', () => {
  it('draws exactly one static frame with no flash, banner, particles or rAF under reduceMotion', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        settings: { reduceMotion: true },
        economy: { coins: 10_000, levels: [5, 0, 0, 0, 0, 0] },
      }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(drawBackdropMock).toHaveBeenCalled(); });
    expect(drawBackdropMock).toHaveBeenCalledTimes(1);
    expect(rafPending.size).toBe(0);
    expect(rafCallCount).toBe(0);

    const input = latestInput();
    expect(input.sim.reduceMotion).toBe(true);
    expect(input.flash).toBe(false);
    expect(input.banner).toBeUndefined();
    expect(input.particles ?? []).toHaveLength(0);
    expect(input.wipe).toBeUndefined();

    // A purchase redraws statically and never flashes or schedules a loop.
    act(() => {
      handle.store.buy(0, 1);
    });
    expect(drawBackdropMock.mock.calls.length).toBeGreaterThan(1);
    const afterBuy = latestInput();
    expect(afterBuy.sim.reduceMotion).toBe(true);
    expect(afterBuy.flash).toBe(false);
    expect(afterBuy.banner).toBeUndefined();
    expect(afterBuy.particles ?? []).toHaveLength(0);
    expect(rafPending.size).toBe(0);
    expect(rafCallCount).toBe(0);
    handle.store.dispose();
  });

  it('sets flash within its window after a main purchase and clears it afterwards', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        economy: { coins: 10_000, levels: [5, 0, 0, 0, 0, 0] },
      }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(1000);
    });
    expect(latestInput().flash).toBe(false);

    act(() => {
      handle.store.buy(0, 1);
    });
    const boughtAt = performance.now();
    await waitFor(() => { expect(rafPending.size).toBe(1); });
    act(() => {
      runFrame(Math.ceil(boughtAt) + 10);
    });
    expect(latestInput().flash).toBe(true);

    act(() => {
      runFrame(Math.ceil(boughtAt) + 700);
    });
    expect(latestInput().flash).toBe(false);
    handle.store.dispose();
  });

  it('shows the relocation wipe/banner and removes the label after 900 ms', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(rafPending.size).toBe(1); });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      act(() => {
        handle.store.openRelocation();
        handle.store.confirmRelocation();
      });
      const wipe = screen.getByTestId('stage-wipe');
      expect(wipe).toHaveTextContent('Amberfield');

      // Let the new city atlas resolve and render the updated canvas.
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(screen.getByRole('img', { name: /Amberfield market:/ })).toBeTruthy();
      act(() => {
        runFrame(performance.now() + 50);
      });
      expect(latestInput().wipe).toEqual({ frame: 0 });
      expect(latestInput().banner?.text).toBe('Amberfield');

      act(() => {
        vi.advanceTimersByTime(900);
      });
      expect(screen.queryByTestId('stage-wipe')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
    handle.store.dispose();
  });

  it('shows no wipe, banner or rAF frame under reduced motion relocation', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        settings: { reduceMotion: true },
        economy: { cityLifetimeCoins: RELOCATION_TARGET },
      }),
    });
    renderWithStore(<CityBackdrop />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    await waitFor(() => { expect(drawBackdropMock).toHaveBeenCalled(); });
    expect(rafPending.size).toBe(0);

    act(() => {
      handle.store.openRelocation();
      handle.store.confirmRelocation();
    });
    expect(screen.queryByTestId('stage-wipe')).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole('img', { name: /Amberfield market:/ })).toBeTruthy();
      expect(latestInput().city).toBe(cityAtlas('amberfield'));
    });
    expect(latestInput().wipe).toBeUndefined();
    expect(latestInput().banner).toBeUndefined();
    expect(rafPending.size).toBe(0);
    handle.store.dispose();
  });

  it('shows the readable fallback note and no canvas when atlas loading fails', async () => {
    loadAtlasMock.mockRejectedValue(new Error('offline'));
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityBackdrop />, handle.store);
    const fallback = await screen.findByRole('note');
    expect(fallback).toHaveTextContent('Stage preview unavailable — controls still work');
    expect(fallback).toHaveClass('fixed', 'inset-0', 'z-0');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByTestId('stage-container')).toBeNull();
    expect(drawBackdropMock).not.toHaveBeenCalled();
    fireEvent.pointerDown(fallback);
    expect(drawBackdropMock).not.toHaveBeenCalled();
    handle.store.dispose();
  });
});
