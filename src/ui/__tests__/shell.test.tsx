/**
 * AppShell, Hud, CityStageView, TapControls, RelocationBar and ToastViewport.
 *
 * Atlas loaders and the 2D canvas context are mocked with recording fakes;
 * ResizeObserver / requestAnimationFrame are driven manually so scaling and
 * animation scheduling can be asserted exactly.
 */
import { act, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite, CustomersMeta } from '../../art/atlas';
import { loadAtlas, loadCustomersMeta } from '../../art/atlas';
import { drawCityStage } from '../../art/cityStage';
import { CITY_DEFS } from '../../game/config';
import { formatFull } from '../../game/format';
import { tapGain } from '../../game/economy';
import { SimulatedAdProvider } from '../../ads/SimulatedAdProvider';
import type { SaveStorage } from '../../store/saveStorage';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import { AppShell } from '../AppShell';
import { CityStageView } from '../CityStageView';
import { Hud } from '../Hud';
import { RelocationBar } from '../RelocationBar';
import { TapControls } from '../TapControls';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn(), loadCustomersMeta: vi.fn() };
});

vi.mock('../../art/cityStage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/cityStage')>();
  return { ...actual, drawCityStage: vi.fn(actual.drawCityStage) };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const loadCustomersMetaMock = vi.mocked(loadCustomersMeta);
const drawCityStageMock = vi.mocked(drawCityStage);

const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const RELOCATION_TARGET = 20_000_000_000;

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
    'bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground', 'tap_burst', 'banner_welcome',
    'coin', 'cust_van', 'cust_bubble',
    ...FONT_CHARS.split('').map((c) => `font_${c}`),
    'font_comma', 'font_dot', 'font_plus', 'font_colon',
    ...['a', 'b', 'c'].flatMap((look) => [`cust_${look}_walk`, `cust_${look}_stand`]),
    'item_drink',
  ];
  const atlas = buildAtlas(names);
  // Background layers cover the logical stage; idle frames animate.
  for (const layer of ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground']) {
    atlas.sprites[layer] = sprite(layer, 180, 208);
  }
  atlas.sprites['tap_burst'] = sprite('tap_burst', 8, 8, 2, 6);
  atlas.sprites['banner_welcome'] = sprite('banner_welcome', 64, 16);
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
      city.businessIds.map((id) => [id, { type: 'person' as const, looks: ['a', 'b', 'c'], item: 'drink' }]),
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
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawImageCalls, setTransformCalls };
}

class FakeResizeObserver {
  static latest: FakeResizeObserver | null = null;
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    FakeResizeObserver.latest = this;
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
  trigger(width: number): void {
    this.callback([{ contentRect: { width } }] as unknown as ResizeObserverEntry[], this);
  }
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

beforeEach(() => {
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
  FakeResizeObserver.latest = null;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  setVisibility('visible');
  loadAtlasMock.mockImplementation((name: string) =>
    Promise.resolve(name === 'common' ? COMMON_ATLAS : CITY_ATLAS),
  );
  loadCustomersMetaMock.mockResolvedValue(META);
  drawCityStageMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  setVisibility('visible');
});

async function renderShell(handle: TestStoreHandle) {
  const view = renderWithStore(<AppShell />, handle.store);
  await screen.findByRole('img', { name: /market:/ });
  return view;
}

describe('AppShell tabs and keyboard', () => {
  it('switches tabs by click and shows real content for built tabs', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();

    expect(screen.getByRole('heading', { name: 'Upgrades', level: 2 })).toBeTruthy();
    await user.click(screen.getByRole('tab', { name: /Daily/ }));
    expect(screen.getByRole('tab', { name: /Daily/ })).toHaveAttribute('aria-selected', 'true');
    // aria-controls only on the selected tab (no dangling references).
    expect(screen.getByRole('tab', { name: /Daily/ })).toHaveAttribute(
      'aria-controls',
      'panel-daily',
    );
    expect(screen.getByRole('tab', { name: /Upgrades/ })).not.toHaveAttribute('aria-controls');
    expect(screen.getByRole('heading', { name: 'Daily', level: 2 })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Daily Streak' })).toBeTruthy();
    expect(screen.queryByText('Daily — coming next')).toBeNull();

    await user.click(screen.getByRole('tab', { name: /Sprint/ }));
    expect(screen.getByRole('heading', { name: 'Hustle Sprint', level: 2 })).toBeTruthy();
    expect(screen.queryByText('Sprint — coming next')).toBeNull();
    await user.click(screen.getByRole('tab', { name: /Crew/ }));
    expect(screen.getByRole('heading', { name: 'Crew', level: 2 })).toBeTruthy();
    expect(screen.getByText('Cashier')).toBeTruthy();
    expect(screen.queryByText('Crew — coming next')).toBeNull();
    await user.click(screen.getByRole('tab', { name: /More/ }));
    expect(screen.getByRole('heading', { name: 'More', level: 2 })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Records' })).toBeTruthy();
    expect(screen.queryByText('More — coming next')).toBeNull();
    handle.store.dispose();
  });

  it('switches tabs with digits 1-5 when no modal/sprint and target is editable-free', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);

    fireEvent.keyDown(document.body, { key: '3' });
    expect(screen.getByRole('heading', { name: 'Hustle Sprint', level: 2 })).toBeTruthy();
    fireEvent.keyDown(document.body, { key: '4' });
    expect(screen.getByRole('heading', { name: 'Crew', level: 2 })).toBeTruthy();
    fireEvent.keyDown(document.body, { key: '1' });
    expect(screen.getByRole('heading', { name: 'Upgrades', level: 2 })).toBeTruthy();
    handle.store.dispose();
  });

  it('ignores digits while a modal is open, with modifiers, and from inputs', async () => {
    const user = userEvent.setup();
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    await renderShell(handle);
    fireEvent.keyDown(document.body, { key: '2', ctrlKey: true });
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');

    act(() => {
      handle.store.openRelocation();
    });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: '2' });
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');

    act(() => {
      handle.store.cancelModal();
    });
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: '2' });
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');
    input.remove();
    await user.click(screen.getByRole('tab', { name: /Upgrades/ }));
    handle.store.dispose();
  });

  it('ignores digits while a simulated ad is active', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    const provider = new SimulatedAdProvider({ now: handle.clock.now });
    const adHandle = createTestStore({
      save: makeSave(NOW),
      adProvider: provider,
      now: handle.clock.now,
    });
    renderWithStore(<AppShell adProvider={provider} />, adHandle.store);
    act(() => {
      adHandle.store.watchAd();
    });
    expect(adHandle.store.getSnapshot().runtime.adSession).not.toBeNull();
    fireEvent.keyDown(document.body, { key: '2' });
    expect(adHandle.store.getSnapshot().runtime.tab).toBe('upgrades');
    act(() => {
      provider.cancel();
    });
    await waitFor(() => {
      expect(adHandle.store.getSnapshot().runtime.adSession).toBeNull();
    });
    fireEvent.keyDown(document.body, { key: '2' });
    expect(adHandle.store.getSnapshot().runtime.tab).toBe('daily');
    adHandle.store.dispose();
    handle.store.dispose();
  });

  it('moves focus and selection with arrow keys inside the tablist', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    const user = userEvent.setup();
    const upgradesTab = screen.getByRole('tab', { name: /Upgrades/ });
    upgradesTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(handle.store.getSnapshot().runtime.tab).toBe('daily');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Daily/ }));
    await user.keyboard('{ArrowLeft}');
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');
    expect(document.activeElement).toBe(upgradesTab);
    handle.store.dispose();
  });

  it('shows daily and crew claimable badges', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        daily: { counters: { taps: 10 } },
        sprint: { wins: 1 },
        staff: { unlockedIds: ['cashier', 'baker', 'packer'] },
      }),
    });
    await renderShell(handle);
    const dailyTab = screen.getByRole('tab', { name: /Daily/ });
    expect(dailyTab.textContent).toContain('1');
    const crewTab = screen.getByRole('tab', { name: /Crew/ });
    // One claimable staff set (Street Crew) + one claimable achievement (First Win).
    expect(crewTab.textContent).toContain('2');
    handle.store.dispose();
  });

  it('taps via Space/Enter on a non-interactive target and prevents default', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    const ev = createEvent.keyDown(document.body, { key: ' ' });
    fireEvent(document.body, ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(1);
    expect(handle.store.getSnapshot().save.economy.coins).toBeGreaterThan(0);

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(2);
    handle.store.dispose();
  });

  it('ignores Space on buttons', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    const tapButton = screen.getByRole('button', { name: /Tap to earn/ });
    fireEvent.keyDown(tapButton, { key: ' ' });
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    handle.store.dispose();
  });

  it('routes Escape from a portaled dialog to the store', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    await renderShell(handle);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Relocate to Amberfield/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    handle.store.dispose();
  });

  it('renders SprintMode instead of HUD controls and tabs during a run', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    renderWithStore(<AppShell />, handle.store);
    const sprintSection = screen.getByRole('region', { name: 'Hustle Sprint' });
    expect(sprintSection).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Market Hustle', level: 1 })).toBeTruthy();
    expect(await screen.findByRole('img', { name: /Sprint market/ })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sound effects' })).toBeNull();

    const sprintCoinsBefore = handle.store.getSnapshot().runtime.sprint?.round.coins ?? -1;
    const mainCoinsBefore = handle.store.getSnapshot().save.economy.coins;
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(handle.store.getSnapshot().runtime.sprint?.round.coins).toBeGreaterThan(sprintCoinsBefore);
    expect(handle.store.getSnapshot().save.economy.coins).toBe(mainCoinsBefore);
    handle.store.dispose();
  });

  it('does not tap the main game during the Sprint round intro', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
    });
    renderWithStore(<AppShell />, handle.store);
    const coinsBefore = handle.store.getSnapshot().save.economy.coins;
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(handle.store.getSnapshot().save.economy.coins).toBe(coinsBefore);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    handle.store.dispose();
  });

  it('ignores digits during Sprint', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
    });
    renderWithStore(<AppShell />, handle.store);
    fireEvent.keyDown(document.body, { key: '2' });
    expect(handle.store.getSnapshot().runtime.tab).toBe('sprint');
    handle.store.dispose();
  });

  it('applies the reduce-motion root class from settings', async () => {
    const reduced = createTestStore({
      save: makeSave(NOW, { settings: { reduceMotion: true } }),
    });
    const first = await renderShell(reduced);
    expect(screen.getByTestId('app-shell')).toHaveClass('reduce-motion');
    first.unmount();
    reduced.store.dispose();

    const normal = createTestStore({ save: makeSave(NOW) });
    await renderShell(normal);
    expect(screen.getByTestId('app-shell')).not.toHaveClass('reduce-motion');
    normal.store.dispose();
  });

  it('has a desktop grid container and a mobile bottom tablist', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    expect(screen.getByTestId('app-grid').className).toContain('lg:grid-cols');
    const tablist = screen.getByRole('tablist', { name: 'Game sections' });
    // Game-layer stacking: below the modal overlay layer (z-60 in index.css).
    expect(tablist.className).toContain('z-10');
    expect(tablist.className).not.toContain('z-[70]');
    expect(tablist.className).toContain('sticky');
    expect(tablist.className).toContain('bottom-0');
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.className).toContain('min-h-[44px]');
    }
    handle.store.dispose();
  });
});

describe('AppShell storage banners and toasts', () => {
  it('renders the corrupt-reset status banner above an open modal', () => {
    const handle = createTestStore({ seedRaw: '{not-json' });
    renderWithStore(<AppShell />, handle.store);
    // The store also toasts the same text, so select the banner by its hook class.
    const banner = document.querySelector('[role="status"].storage-banner');
    expect(banner).not.toBeNull();
    expect(banner).toHaveTextContent('Save was damaged — started fresh');
    // In-flow sticky banner: occupies layout so it never covers the HUD.
    expect(banner).toHaveClass('sticky');
    expect(banner).not.toHaveClass('fixed');
    expect(screen.getByRole('dialog')).toBeTruthy();
    handle.store.dispose();
  });

  it('renders the storage-unavailable alert banner', () => {
    const storage: SaveStorage = {
      load: (_now, makeFresh) => ({ save: makeFresh(), notice: 'storage-unavailable' }),
      save: () => false,
    };
    const handle = createTestStore({ storage });
    renderWithStore(<AppShell />, handle.store);
    const banner = screen.getByRole('alert');
    expect(banner).toHaveTextContent('Storage unavailable — progress won’t be saved this session');
    expect(banner).toHaveClass('storage-banner');
    expect(banner).toHaveClass('sticky');
    expect(banner).not.toHaveClass('fixed');
    handle.store.dispose();
  });

  it('renders ToastViewport after the modal host with a polite live region and dismisses toasts', async () => {
    const storage: SaveStorage = {
      load: (_now, makeFresh) => ({ save: makeFresh(), notice: 'storage-unavailable' }),
      save: () => false,
    };
    const handle = createTestStore({ storage });
    const user = userEvent.setup();
    renderWithStore(<AppShell />, handle.store);

    const viewport = screen.getByTestId('toast-viewport');
    expect(viewport).toHaveAttribute('aria-live', 'polite');
    expect(viewport).toHaveAttribute('aria-atomic', 'false');
    expect(viewport).toHaveClass('toast-viewport');
    const modalHost = screen.getByTestId('modal-host');
    expect(modalHost.compareDocumentPosition(viewport) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(within(viewport).getByRole('status')).toHaveTextContent(
      'Storage unavailable — progress won’t be saved this session',
    );
    await user.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(handle.store.getSnapshot().runtime.toasts).toHaveLength(0);
    handle.store.dispose();
  });
});

describe('Hud', () => {
  it('exposes city step heading, exact coin label, toggles and boost text', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        economy: { coins: 1234.5 },
        boost: { remainingMs: 60_000 },
        rp: {
          nextEntryId: 2,
          entries: [{ id: 1, at: NOW, type: 'ad', amount: 17, source: 'ad:t1' }],
        },
      }),
    });
    renderWithStore(<Hud />, handle.store);

    expect(screen.getByRole('heading', { name: 'Brightport — City 1' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '1,234.5 coins' })).toBeTruthy();
    expect(screen.getByText('Coins', { exact: true })).toBeTruthy();
    expect(screen.getByText(/×2 Boost/)).toBeTruthy();
    expect(screen.getByText(/Preview RP/)).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();

    const sfx = screen.getByRole('button', { name: 'Sound effects' });
    expect(sfx).toHaveAttribute('aria-pressed', 'true');
    const user = userEvent.setup();
    await user.click(sfx);
    expect(handle.store.getSnapshot().save.settings.sfx).toBe(false);
    expect(sfx).toHaveAttribute('aria-pressed', 'false');

    const music = screen.getByRole('button', { name: 'Music' });
    expect(music).toHaveAttribute('aria-pressed', 'true');
    await user.click(music);
    expect(handle.store.getSnapshot().save.settings.music).toBe(false);

    await user.click(screen.getByRole('button', { name: 'How to Play' }));
    expect(handle.store.getSnapshot().runtime.modal).toEqual({ kind: 'onboarding', replay: true });
    handle.store.dispose();
  });
});

describe('CityStageView', () => {
  it('uses integer 2x scale at 539px and 3x at 540px with fixed CSS size', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityStageView />, handle.store);
    const canvas = await screen.findByRole('img', { name: /Brightport market:/ });
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    const stage = canvas as HTMLCanvasElement;
    expect(stage.width).toBe(360);
    expect(stage.height).toBe(416);
    expect(stage.style.width).toBe('360px');
    expect(stage.style.height).toBe('416px');
    expect(stage.style.maxWidth).toBe('');
    expect(stage.style.imageRendering).toBe('pixelated');

    act(() => {
      FakeResizeObserver.latest?.trigger(539);
    });
    expect(stage.width).toBe(360);
    act(() => {
      FakeResizeObserver.latest?.trigger(540);
    });
    expect(stage.width).toBe(540);
    expect(stage.height).toBe(624);
    expect(stage.style.width).toBe('540px');
    handle.store.dispose();
  });

  it('calls tapMain on canvas pointerdown in main mode', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityStageView />, handle.store);
    const canvas = await screen.findByRole('img', { name: /market:/ });
    // Pointerdowns on the wrapper/margins do not count — canvas only.
    fireEvent.pointerDown(screen.getByTestId('stage-container'));
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    fireEvent.pointerDown(canvas);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(1);
    handle.store.dispose();
  });

  it('calls tapSprint on canvas pointerdown in sprint mode', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    renderWithStore(<CityStageView mode="sprint" />, handle.store);
    const canvas = await screen.findByRole('img', { name: /Sprint/ });
    const before = handle.store.getSnapshot().runtime.sprint?.round.coins ?? -1;
    fireEvent.pointerDown(canvas);
    expect(handle.store.getSnapshot().runtime.sprint?.round.coins).toBeGreaterThan(before);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    handle.store.dispose();
  });

  it('cancels rAF while document hidden and restarts when visible', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<CityStageView />, handle.store);
    await screen.findByRole('img', { name: /market:/ });
    expect(rafPending.size).toBeGreaterThan(0);

    // Deliver at least one frame before hiding (regression: restart used to
    // depend on lastTimestamp still being null).
    act(() => {
      runFrame(16);
    });
    expect(rafPending.size).toBeGreaterThan(0);
    const drawsBeforeHide = drawCityStageMock.mock.calls.length;

    setVisibility('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(cancelCallCount).toBeGreaterThan(0);
    expect(rafPending.size).toBe(0);
    const callsAfterHide = rafCallCount;

    setVisibility('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(rafCallCount).toBeGreaterThan(callsAfterHide);
    expect(rafPending.size).toBeGreaterThan(0);

    act(() => {
      runFrame(48);
    });
    expect(drawCityStageMock.mock.calls.length).toBeGreaterThan(drawsBeforeHide);
    handle.store.dispose();
  });

  it('passes static poses and no flash/banner/particles under reduceMotion', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        settings: { reduceMotion: true },
        economy: { coins: 10_000, levels: [5, 0, 0, 0, 0, 0] },
      }),
    });
    renderWithStore(<CityStageView />, handle.store);
    await screen.findByRole('img', { name: /market:/ });
    await waitFor(() => {
      expect(drawCityStageMock).toHaveBeenCalled();
    });
    act(() => {
      handle.store.buy(0, 1);
    });
    const lastCall = drawCityStageMock.mock.calls.at(-1);
    expect(lastCall).toBeDefined();
    const input = lastCall?.[1];
    expect(input?.sim.reduceMotion).toBe(true);
    expect(input?.flash).toBe(false);
    expect(input?.banner).toBeUndefined();
    expect(input?.particles ?? []).toHaveLength(0);
    // Reduced-motion stage must not run an animation loop.
    expect(rafPending.size).toBe(0);
    handle.store.dispose();
  });

  it('shows the readable fallback panel when atlas loading fails', async () => {
    loadAtlasMock.mockRejectedValue(new Error('offline'));
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(
      <>
        <CityStageView />
        <TapControls />
      </>,
      handle.store,
    );
    const fallback = await screen.findByText('Stage preview unavailable — controls still work');
    expect(fallback).toBeTruthy();
    // Tapping the fallback panel itself does not tap the market (canvas only).
    fireEvent.pointerDown(fallback);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    expect(screen.queryByRole('img', { name: /market:/ })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Tap to earn/ }));
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(1);
    handle.store.dispose();
  });

  it('shows a wipe banner with the new city name after relocation unless reduced', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<CityStageView />, handle.store);
    await screen.findByRole('img', { name: /Brightport market:/ });
    act(() => {
      handle.store.openRelocation();
      handle.store.confirmRelocation();
    });
    expect(await screen.findByTestId('stage-wipe')).toHaveTextContent('Amberfield');
    handle.store.dispose();
  });
});

describe('TapControls and RelocationBar', () => {
  it('tap button aria-label carries exact gain and clicking taps', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { levels: [10, 0, 0, 0, 0, 0] } }),
    });
    renderWithStore(<TapControls />, handle.store);
    const gain = tapGain(handle.store.getSnapshot().save);
    const button = screen.getByRole('button', {
      name: `Tap to earn ${formatFull(gain)} coins`,
    });
    expect(button.textContent).toContain('+');
    const user = userEvent.setup();
    await user.click(button);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(1);
    handle.store.dispose();
  });

  it('shows and dismisses the first-tap hint', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<TapControls />, handle.store);
    expect(screen.getByText('Tap the market to earn coins')).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Dismiss tap hint/ }));
    expect(handle.store.getSnapshot().save.onboarding.tipsSeen).toContain('tap-hint');
    expect(screen.queryByText('Tap the market to earn coins')).toBeNull();
    handle.store.dispose();
  });

  it('disables Watch Ad with a visible cooldown reason, enables when eligible', () => {
    const cooling = createTestStore({
      save: makeSave(NOW, { boost: { cooldownMs: 20_000 } }),
    });
    const first = renderWithStore(<TapControls />, cooling.store);
    const disabled = screen.getByRole('button', { name: 'Watch Ad' });
    expect(disabled).toBeDisabled();
    expect(screen.getByText(/Cooldown: 20s/)).toBeTruthy();
    first.unmount();
    cooling.store.dispose();

    const eligible = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<TapControls />, eligible.store);
    const enabled = screen.getByRole('button', { name: 'Watch Ad' });
    expect(enabled).toBeEnabled();
    expect(enabled.textContent).toContain('+10 Preview RP');
    expect(enabled.textContent).toContain('1h');
    handleCleanupAd(eligible);
    eligible.store.dispose();
  });

  it('relocation bar exposes progress values, bonus text and ready button', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET / 2 } }),
    });
    const first = renderWithStore(<RelocationBar />, handle.store);
    const bar = screen.getByRole('progressbar', { name: 'Relocation progress' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', String(RELOCATION_TARGET));
    expect(bar).toHaveAttribute('aria-valuenow', String(RELOCATION_TARGET / 2));
    const section = screen.getByRole('region', { name: 'Relocation' });
    expect(section.textContent).toContain('10B / 20B');
    expect(section.textContent).toContain('Stay bonus +0%');
    expect(section.textContent).toContain('+30% at 40B');
    expect(screen.queryByRole('button', { name: /Relocate to/ })).toBeNull();
    first.unmount();
    handle.store.dispose();

    const ready = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<RelocationBar />, ready.store);
    expect(screen.getByText(/Stay bonus \+0%/)).toBeTruthy();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Relocate to Amberfield' }));
    expect(ready.store.getSnapshot().runtime.modal).toEqual({ kind: 'relocation' });
    expect(screen.getByText(/Relocate when ready/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Dismiss relocation hint/ }));
    expect(ready.store.getSnapshot().save.onboarding.tipsSeen).toContain('relocation-ready');
    ready.store.dispose();
  });
});

function handleCleanupAd(handle: TestStoreHandle): void {
  act(() => {
    handle.store.watchAd();
  });
  expect(handle.store.getSnapshot().runtime.adSession).not.toBeNull();
  const presenter = handle.store.getAdPresenter();
  act(() => {
    presenter?.cancel();
  });
}
