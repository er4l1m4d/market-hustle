/**
 * App wiring: store lifecycle effects, visibility/pagehide hooks, shell
 * rendering and the ErrorBoundary fallback. Art is mocked; no real audio.
 */
import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite, CustomersMeta } from './art/atlas';
import { loadAtlas, loadCustomersMeta } from './art/atlas';
import { drawBackdrop } from './art/cityStage';
import { CITY_DEFS } from './game/config';
import { createTestStore, makeSave } from './test/fixtures';
import App from './App';

vi.mock('./art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

vi.mock('./art/cityStage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./art/cityStage')>();
  return { ...actual, drawBackdrop: vi.fn(actual.drawBackdrop) };
});

// Audio wiring has its own suite; stub the manager here so App tests never
// construct real engines (and a throwing-store render reaches the boundary).
vi.mock('./audio/audioManager', () => ({
  AudioManager: class {
    attach(): () => void {
      return () => undefined;
    }
  },
}));

const loadAtlasMock = vi.mocked(loadAtlas);
const loadCustomersMetaMock = vi.mocked(loadCustomersMeta);
const drawBackdropMock = vi.mocked(drawBackdrop);

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();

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

const FONT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:+';
const COMMON_ATLAS: Atlas = (() => {
  const names = [
    'bg_sky',
    'bg_skyline',
    'bg_midground',
    'bg_ground',
    'tap_burst',
    'banner_welcome',
    'coin',
    'rp',
    'icon_wallet',
    'icon_crew',
    'icon_watch_ad',
    'boost_x2',
    'boost_hours',
    'trophy',
    'truck',
    'cust_van',
    'cust_bubble',
    'panel_9slice',
    'modal_9slice',
    'toast_9slice',
    'toast_warn',
    'toast_ok',
    'button_normal',
    'button_pressed',
    'button_disabled',
    'button_glow',
    'tab_bg_on',
    'tab_bg_off',
    'tab_business',
    'tab_business_off',
    'tab_goals',
    'tab_goals_off',
    'tab_ranks',
    'tab_ranks_off',
    'tab_staff',
    'tab_staff_off',
    'tab_wallet',
    'tab_wallet_off',
    'bar_frame',
    'bar_fill_green',
    'bar_fill_blue',
    'bar_fill_ember',
    'timer_ring',
    'wait_pips',
    'levelup',
    'badge_stall',
    'badge_shop',
    'badge_cafe',
    'badge_workshop',
    'badge_warehouse',
    'badge_hq',
    'goal_done',
    'goal_empty',
    'flame_1',
    'flame_2',
    'flame_3',
    'streak_freeze',
    'cust_heart',
    'staff_frame_common',
    'staff_frame_rare',
    'staff_frame_epic',
    ...FONT_CHARS.split('').map((c) => `font_${c}`),
    'font_comma',
    'font_dot',
    'font_plus',
    'font_colon',
    ...['a', 'b', 'c'].flatMap((look) => [`cust_${look}_walk`, `cust_${look}_stand`]),
    'item_drink',
  ];
  const atlas = buildAtlas(names);
  for (const layer of ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground']) {
    atlas.sprites[layer] = sprite(layer, 180, 208);
  }
  atlas.sprites['tap_burst'] = sprite('tap_burst', 8, 8, 2, 6);
  atlas.sprites['banner_welcome'] = sprite('banner_welcome', 64, 16);
  atlas.sprites['timer_ring'] = sprite('timer_ring', 24, 24, 13, 0);
  atlas.sprites['wait_pips'] = sprite('wait_pips', 56, 16, 4, 0);
  atlas.sprites['bar_frame'] = sprite('bar_frame', 16, 8);
  atlas.sprites['panel_9slice'] = sprite('panel_9slice', 24, 24);
  atlas.sprites['modal_9slice'] = sprite('modal_9slice', 32, 32);
  return atlas;
})();

const CITY_ATLAS: Atlas = (() => {
  const names: string[] = [];
  for (const city of CITY_DEFS) {
    for (const id of city.businessIds) {
      names.push(`${id}_idle`, `${id}_flash`, `${id}_locked`, `${id}_icon`);
    }
  }
  const atlas = buildAtlas(names);
  for (const city of CITY_DEFS) {
    for (const id of city.businessIds) {
      atlas.sprites[`${id}_idle`] = sprite(`${id}_idle`, 64, 48, 2, 2);
      atlas.sprites[`${id}_icon`] = sprite(`${id}_icon`, 16, 16);
    }
  }
  return atlas;
})();

const META: CustomersMeta = {
  fps: 10,
  phases_in_frames: { walk_in: 10, order: 10, receive: 10, pay: 10, walk_out: 10 },
  crowd_by_level: { '1-24': 1, '25-49': 2, '50+': 3 },
  stagger_frames: 5,
  floor_y: 180,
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

class FakeResizeObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  trigger(width: number): void {
    this.callback(
      [{ contentRect: { width } }] as unknown as ResizeObserverEntry[],
      this,
    );
  }
  observe(): void {
    return undefined;
  }
  unobserve(): void {
    return undefined;
  }
  disconnect(): void {
    return undefined;
  }
}

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

beforeEach(() => {
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    drawImage: (): void => undefined,
    fillRect: (): void => undefined,
    setTransform: (): void => undefined,
    clearRect: (): void => undefined,
    save: (): void => undefined,
    restore: (): void => undefined,
  } as unknown as CanvasRenderingContext2D;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
  const pending = new Map<number, FrameRequestCallback>();
  let seq = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    seq += 1;
    pending.set(seq, cb);
    return seq;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    pending.delete(id);
  });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  setVisibility('visible');
  loadAtlasMock.mockImplementation((name: string) =>
    Promise.resolve(name === 'common' ? COMMON_ATLAS : CITY_ATLAS),
  );
  loadCustomersMetaMock.mockResolvedValue(META);
  drawBackdropMock.mockClear();
  Object.defineProperty(window, 'Telegram', { configurable: true, value: undefined });
});

afterEach(() => {
  vi.unstubAllGlobals();
  setVisibility('visible');
  vi.restoreAllMocks();
});

describe('App', () => {
  it('starts the store on mount, renders the heading and tabs, and stops on unmount', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const startSpy = vi.spyOn(handle.store, 'start');
    const stopSpy = vi.spyOn(handle.store, 'stop');
    const view = render(<App store={handle.store} />);

    expect(startSpy).toHaveBeenCalled();
    expect(screen.getByRole('img', { name: 'Brightport' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Game sections' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Shop/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Sprint/ })).toBeTruthy();
    expect(screen.getByText(/TAP TO SELL/)).toBeTruthy();

    view.unmount();
    expect(stopSpy).toHaveBeenCalled();
    handle.store.dispose();
  });

  it('always offers shopkeeper creation even when a new player skips the tutorial', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { onboarding: { completed: false } }),
    });
    render(<App store={handle.store} />);

    fireEvent.click(screen.getByRole('button', { name: 'Skip tutorial' }));
    expect(screen.getByRole('group', { name: 'Skin tone' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Accessory' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Start hustling!' }));
    expect(handle.store.getSnapshot().save.onboarding.completed).toBe(true);
    handle.store.dispose();
  });

  it('routes document visibilitychange to handleVisibilityChange', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const visSpy = vi.spyOn(handle.store, 'handleVisibilityChange');
    render(<App store={handle.store} />);

    setVisibility('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(visSpy).toHaveBeenCalledWith(false);

    setVisibility('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(visSpy).toHaveBeenCalledWith(true);
    handle.store.dispose();
  });

  it('flushes the save on pagehide', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const flushSpy = vi.spyOn(handle.store, 'flushSave');
    render(<App store={handle.store} />);
    act(() => {
      fireEvent(window, new Event('pagehide'));
    });
    expect(flushSpy).toHaveBeenCalled();
    handle.store.dispose();
  });

  it('does not reset state under StrictMode remount', () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 42 } }),
    });
    const coins = handle.store.getSnapshot().save.economy.coins;
    const view = render(
      <StrictMode>
        <App store={handle.store} />
      </StrictMode>,
    );
    expect(screen.getByRole('img', { name: 'Brightport' })).toBeTruthy();
    expect(handle.store.getSnapshot().save.economy.coins).toBe(coins);
    view.unmount();

    render(<App store={handle.store} />);
    expect(handle.store.getSnapshot().save.economy.coins).toBe(coins);
    expect(screen.getByText(/TAP TO SELL/)).toBeTruthy();
    handle.store.dispose();
  });

  it('catches a throwing child in the ErrorBoundary fallback with Reload and Reset actions', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const handle = createTestStore({ save: makeSave(NOW) });
    vi.spyOn(handle.store, 'getSnapshot').mockImplementation(() => {
      throw new Error('render boom');
    });
    render(<App store={handle.store} />);
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reset save' })).toBeTruthy();
    handle.store.dispose();
  });
});
