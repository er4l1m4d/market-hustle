/**
 * AppShell, Hud, CityBackdrop, TapControls, RelocationBar and ToastViewport.
 *
 * Atlas loaders and the 2D canvas context are mocked with recording fakes;
 * requestAnimationFrame is stubbed so backdrop frames never run implicitly.
 */
import { act, createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite, CustomersMeta } from '../../art/atlas';
import { loadAtlas, loadCustomersMeta } from '../../art/atlas';
import { drawBackdrop } from '../../art/cityStage';
import { CITY_DEFS, STAFF_DEFS } from '../../game/config';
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
import { Hud } from '../Hud';
import { clearAtlasHookCache } from '../kit/atlas';
import { RelocationBar } from '../RelocationBar';
import { TapControls } from '../TapControls';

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

function sprite(name: string, w = 8, h = 8, frames = 1, fps = 0, x = 0, y = 0): AtlasSprite {
  return { name, x, y, w, h, frames, fps };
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
    'panel_9slice', 'modal_9slice', 'toast_9slice', 'toast_warn', 'toast_ok', 'btn_close',
    'icon_sleep',
    'button_normal', 'button_pressed', 'button_disabled', 'button_glow',
    'tab_bg_on', 'tab_bg_off',
    'tab_business', 'tab_business_off', 'tab_goals', 'tab_goals_off',
    'tab_ranks', 'tab_ranks_off', 'tab_staff', 'tab_staff_off', 'tab_wallet', 'tab_wallet_off',
    'rp', 'icon_wallet', 'boost_x2', 'boost_hours', 'icon_crew', 'trophy', 'chest_closed',
    'goal_done', 'goal_empty', 'flame_1', 'flame_2', 'flame_3', 'streak_freeze', 'cust_heart',
    'icon_watch_ad', 'truck', 'levelup', 'timer_ring', 'wait_pips',
    'badge_stall', 'badge_shop', 'badge_cafe', 'badge_workshop', 'badge_warehouse', 'badge_hq',
    'bar_frame', 'bar_fill_green', 'bar_fill_blue', 'bar_fill_ember',
    'staff_frame_common', 'staff_frame_rare', 'staff_frame_epic',
    ...STAFF_DEFS.flatMap((def) => [`staff_${def.id}`, `perk_${def.perk}`]),
    ...FONT_CHARS.split('').map((c) => `font_${c}`),
    'font_comma', 'font_dot', 'font_plus', 'font_colon',
    ...['a', 'b', 'c'].flatMap((look) => [`cust_${look}_walk`, `cust_${look}_stand`]),
    'item_drink',
  ];
  const atlas = buildAtlas(names);
  // Background layers cover the logical stage; idle frames animate.
  for (const layer of ['bg_sky', 'bg_skyline', 'bg_midground', 'bg_ground']) {
    atlas.sprites[layer] = sprite(layer, 180, 320);
  }
  atlas.sprites['panel_9slice'] = sprite('panel_9slice', 24, 24);
  atlas.sprites['modal_9slice'] = sprite('modal_9slice', 32, 32);
  // Give toast/close chrome non-overlapping atlas coords so draw calls can be attributed.
  atlas.sprites['toast_9slice'] = sprite('toast_9slice', 24, 24, 1, 0, 1000);
  atlas.sprites['toast_ok'] = sprite('toast_ok', 16, 16, 1, 0, 1100);
  atlas.sprites['toast_warn'] = sprite('toast_warn', 16, 16, 1, 0, 1200);
  atlas.sprites['btn_close'] = sprite('btn_close', 16, 16, 1, 0, 1300);
  atlas.sprites['icon_sleep'] = sprite('icon_sleep', 24, 24, 1, 0, 1400);
  atlas.sprites['button_normal'] = sprite('button_normal', 48, 16);
  atlas.sprites['button_pressed'] = sprite('button_pressed', 48, 16);
  atlas.sprites['button_disabled'] = sprite('button_disabled', 48, 16);
  atlas.sprites['button_glow'] = sprite('button_glow', 48, 16);
  atlas.sprites['tab_bg_on'] = sprite('tab_bg_on', 32, 24);
  atlas.sprites['tab_bg_off'] = sprite('tab_bg_off', 32, 24);
  atlas.sprites['boost_hours'] = sprite('boost_hours', 40, 16, 4, 0);
  atlas.sprites['tap_burst'] = sprite('tap_burst', 8, 8, 2, 6);
  atlas.sprites['banner_welcome'] = sprite('banner_welcome', 64, 16);
  atlas.sprites['bar_frame'] = sprite('bar_frame', 16, 8);
  atlas.sprites['timer_ring'] = sprite('timer_ring', 24, 24, 13, 0);
  atlas.sprites['wait_pips'] = sprite('wait_pips', 56, 16, 4, 0);
  atlas.sprites['trophy'] = sprite('trophy', 24, 24, 2, 2);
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

function drawsForSprite(calls: unknown[][], definition: AtlasSprite | undefined): unknown[][] {
  if (!definition) return [];
  return calls.filter((args) => {
    const sx = args[1];
    const sy = args[2];
    return (
      typeof sx === 'number' &&
      typeof sy === 'number' &&
      sx >= definition.x &&
      sx < definition.x + definition.w &&
      sy >= definition.y &&
      sy < definition.y + definition.h
    );
  });
}

function uniqueDrawSources(calls: unknown[][]): string[] {
  return [
    ...new Set(
      calls.map(
        (args) => `${String(args[1])},${String(args[2])},${String(args[3])},${String(args[4])}`,
      ),
    ),
  ];
}

let fakeCtx: FakeContext;
let rafSeq = 0;

beforeEach(() => {
  clearAtlasHookCache();
  fakeCtx = makeFakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx.ctx);
  rafSeq = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => {
    rafSeq += 1;
    return rafSeq;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
  loadAtlasMock.mockImplementation((name: string) =>
    Promise.resolve(name === 'common' ? COMMON_ATLAS : CITY_ATLAS),
  );
  loadCustomersMetaMock.mockResolvedValue(META);
  drawBackdropMock.mockClear();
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
    expect(screen.getByLabelText('1 claimable')).toBeTruthy();
    const crewTab = screen.getByRole('tab', { name: /Crew/ });
    // One claimable staff set (Street Crew) + one claimable achievement (First Win).
    expect(crewTab.textContent).toContain('2');
    expect(screen.getByLabelText('2 claimable')).toBeTruthy();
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
    const timer = screen.getByRole('progressbar', { name: 'Sprint timer' });
    expect(timer).toHaveAttribute('data-kind', 'timer');
    expect(timer.querySelector('canvas')).not.toBeNull();
    const quota = screen.getByRole('progressbar', { name: 'Round quota progress' });
    expect(quota).toHaveAttribute('data-kind', 'pips');
    expect(quota.querySelector('canvas')).not.toBeNull();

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

  it('has a desktop grid container and a mobile bottom tablist skinned with sprite tabs', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    expect(screen.getByTestId('app-grid').className).toContain('lg:grid-cols');
    // Mobile-first order: console first, action column below it on phones and
    // back on the left from the desktop breakpoint up.
    const consoleMain = screen.getByRole('main', { name: 'Game console' });
    expect(consoleMain.className).toContain('order-1');
    expect(consoleMain.className).toContain('lg:order-2');
    const tapButton = screen.getByRole('button', { name: /^Tap to earn / });
    expect(tapButton.closest('.tap-dock')).not.toBeNull();
    const tablist = screen.getByRole('tablist', { name: 'Game sections' });
    // Game-layer stacking: below the modal overlay layer (z-60 in index.css).
    expect(tablist.className).toContain('z-10');
    expect(tablist.className).not.toContain('z-[70]');
    expect(tablist.className).toContain('sticky');
    expect(tablist.className).toContain('bottom-0');
    expect(tablist.className).toContain('tabbar');
    expect(tablist.className).toContain('bg-transparent');
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    for (const tab of tabs) {
      expect(tab.className).toContain('min-h-[44px]');
    }
    const upgradesTab = screen.getByRole('tab', { name: 'Upgrades' });
    const dailyTab = screen.getByRole('tab', { name: 'Daily' });
    expect(upgradesTab).toHaveAttribute('id', 'tab-upgrades');
    expect(upgradesTab).toHaveAttribute('tabindex', '0');
    expect(upgradesTab).toHaveAttribute('aria-selected', 'true');
    expect(dailyTab).toHaveAttribute('id', 'tab-daily');
    expect(dailyTab).toHaveAttribute('tabindex', '-1');
    expect(dailyTab).toHaveAttribute('aria-selected', 'false');
    await waitFor(() => {
      expect(upgradesTab.querySelector('canvas[data-sprite="tab_business"]')).not.toBeNull();
      expect(dailyTab.querySelector('canvas[data-sprite="tab_goals_off"]')).not.toBeNull();
    });
    handle.store.dispose();
  });
});

describe('AppShell storage banners and toasts', () => {
  it('renders the corrupt-reset status banner above an open modal', async () => {
    const handle = createTestStore({ seedRaw: '{not-json' });
    renderWithStore(<AppShell />, handle.store);
    // The store also toasts the same text, so select the banner by its hook class.
    const banner = document.querySelector('[role="status"].storage-banner');
    expect(banner).not.toBeNull();
    expect(banner).toHaveTextContent('Save was damaged — started fresh');
    // In-flow sticky banner: occupies layout so it never covers the HUD.
    expect(banner).toHaveClass('sticky');
    expect(banner).toHaveClass('top-0');
    expect(banner).not.toHaveClass('fixed');
    expect(banner?.querySelector('.sprite-panel')).not.toBeNull();
    expect(screen.getByRole('dialog')).toBeTruthy();
    await waitFor(() => {
      expect(banner?.querySelector('canvas[data-sprite="toast_warn"]')).not.toBeNull();
    });
    handle.store.dispose();
  });

  it('renders the storage-unavailable alert banner', async () => {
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
    expect(banner).toHaveClass('top-0');
    expect(banner).not.toHaveClass('fixed');
    await waitFor(() => {
      expect(banner.querySelector('canvas[data-sprite="toast_warn"]')).not.toBeNull();
    });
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

    const status = within(viewport).getByRole('status');
    expect(status).toHaveTextContent(
      'Storage unavailable — progress won’t be saved this session',
    );
    expect(status).toHaveClass('pointer-events-auto');
    const toastFrame = status.querySelector('.sprite-toast');
    expect(toastFrame).not.toBeNull();
    expect(toastFrame?.querySelector(':scope > canvas[aria-hidden="true"]')).not.toBeNull();
    await waitFor(() => {
      expect(status.querySelector('canvas[data-sprite="toast_warn"]')).not.toBeNull();
      expect(
        uniqueDrawSources(
          drawsForSprite(fakeCtx.drawImageCalls, COMMON_ATLAS.sprites['toast_9slice']),
        ),
      ).toHaveLength(9);
    });
    expect(status.querySelector('canvas[data-sprite="toast_ok"]')).toBeNull();
    const dismiss = within(viewport).getByRole('button', { name: 'Dismiss notification' });
    expect(dismiss).toHaveClass('sprite-button');
    await user.click(dismiss);
    expect(handle.store.getSnapshot().runtime.toasts).toHaveLength(0);
    handle.store.dispose();
  });

  it('draws toast_ok for a success toast', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 1000 } }),
    });
    renderWithStore(<AppShell />, handle.store);
    act(() => {
      handle.store.buy(0, 1);
    });
    const viewport = screen.getByTestId('toast-viewport');
    const status = within(viewport).getByRole('status');
    expect(status).toHaveTextContent('Street Stand unlocked');
    await waitFor(() => {
      expect(status.querySelector('canvas[data-sprite="toast_ok"]')).not.toBeNull();
      expect(
        uniqueDrawSources(
          drawsForSprite(fakeCtx.drawImageCalls, COMMON_ATLAS.sprites['toast_9slice']),
        ),
      ).toHaveLength(9);
    });
    expect(status.querySelector('canvas[data-sprite="toast_warn"]')).toBeNull();
    handle.store.dispose();
  });

  it('draws toast_ok for an info toast', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        daily: { dayKey: '2026-01-14' },
        ads: { dayKey: '2026-01-14' },
      }),
    });
    renderWithStore(<AppShell />, handle.store);
    const viewport = screen.getByTestId('toast-viewport');
    const status = within(viewport).getByRole('status');
    expect(status).toHaveTextContent('A new day in the market — daily goals refreshed');
    await waitFor(() => {
      expect(status.querySelector('canvas[data-sprite="toast_ok"]')).not.toBeNull();
    });
    expect(status.querySelector('canvas[data-sprite="toast_warn"]')).toBeNull();
    handle.store.dispose();
  });
});

describe('Upgrades building sprites', () => {
  it('shows building, icon and tier badge sprites from the current city atlas', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    await renderShell(handle);
    const stand = screen.getByRole('article', { name: 'Street Stand' });
    await waitFor(() => {
      expect(stand.querySelector('canvas[data-sprite="street_stand_idle"]')).not.toBeNull();
    });
    expect(stand.querySelector('canvas[data-sprite="street_stand_idle"]')).toHaveAttribute(
      'data-atlas',
      'brightport',
    );
    expect(stand.querySelector('canvas[data-sprite="street_stand_icon"]')).toHaveAttribute(
      'data-atlas',
      'brightport',
    );
    expect(stand.querySelector('canvas[data-sprite="badge_stall"]')).not.toBeNull();
    const shop = screen.getByRole('article', { name: 'Corner Shop' });
    expect(shop.querySelector('canvas[data-sprite="corner_shop_locked"]')).not.toBeNull();
    expect(shop.querySelector('canvas[data-sprite="corner_shop_icon"]')).not.toBeNull();
    expect(shop.querySelector('canvas[data-sprite="badge_shop"]')).not.toBeNull();
    handle.store.dispose();
  });

  it('flashes an owned building on purchase in main mode and reverts it after the timer', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { coins: 1000, levels: [3, 0, 0, 0, 0, 0] } }),
    });
    await renderShell(handle);
    const card = screen.getByRole('article', { name: 'Street Stand' });
    await waitFor(() => {
      expect(card.querySelector('canvas[data-sprite="street_stand_idle"]')).not.toBeNull();
    });
    act(() => {
      handle.store.buy(0, 1);
    });
    await waitFor(() => {
      expect(card.querySelector('canvas[data-sprite="street_stand_flash"]')).not.toBeNull();
      expect(card.querySelector('canvas[data-sprite="levelup"]')).not.toBeNull();
    });
    expect(card.querySelector('canvas[data-sprite="street_stand_idle"]')).toBeNull();
    await waitFor(
      () => {
        expect(card.querySelector('canvas[data-sprite="street_stand_flash"]')).toBeNull();
        expect(card.querySelector('canvas[data-sprite="street_stand_idle"]')).not.toBeNull();
      },
      { timeout: 1500 },
    );
    expect(card.querySelector('canvas[data-sprite="levelup"]')).not.toBeNull();
    await waitFor(
      () => {
        expect(card.querySelector('canvas[data-sprite="levelup"]')).toBeNull();
      },
      { timeout: 1500 },
    );
    handle.store.dispose();
  });

  it('never shows flash or levelup sprites under reduceMotion', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        settings: { reduceMotion: true },
        economy: { coins: 1000, levels: [3, 0, 0, 0, 0, 0] },
      }),
    });
    await renderShell(handle);
    const card = screen.getByRole('article', { name: 'Street Stand' });
    await waitFor(() => {
      expect(card.querySelector('canvas[data-sprite="street_stand_idle"]')).not.toBeNull();
    });
    act(() => {
      handle.store.buy(0, 1);
    });
    expect(card.querySelector('canvas[data-sprite="street_stand_flash"]')).toBeNull();
    expect(card.querySelector('canvas[data-sprite="levelup"]')).toBeNull();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });
    expect(card.querySelector('canvas[data-sprite="street_stand_flash"]')).toBeNull();
    expect(card.querySelector('canvas[data-sprite="levelup"]')).toBeNull();
    expect(card.querySelector('canvas[data-sprite="street_stand_idle"]')).not.toBeNull();
    handle.store.dispose();
  });

  it('switches business cards to the relocated city atlas sprites', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { economy: { relocationCount: 1 } }),
    });
    await renderShell(handle);
    const cart = screen.getByRole('article', { name: 'Fruit Cart' });
    const seedShop = screen.getByRole('article', { name: 'Seed Shop' });
    await waitFor(() => {
      expect(cart.querySelector('canvas[data-sprite="fruit_cart_idle"]')).toHaveAttribute(
        'data-atlas',
        'amberfield',
      );
    });
    expect(cart.querySelector('canvas[data-sprite="fruit_cart_icon"]')).toHaveAttribute(
      'data-atlas',
      'amberfield',
    );
    expect(cart.querySelector('canvas[data-sprite="badge_stall"]')).not.toBeNull();
    expect(seedShop.querySelector('canvas[data-sprite="seed_shop_locked"]')).toHaveAttribute(
      'data-atlas',
      'amberfield',
    );
    handle.store.dispose();
  });
});

describe('Hud', () => {
  it('exposes the city heading, exact coin label, RP chip and boost text without utility buttons', async () => {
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
    expect(screen.getByLabelText('0 coins per second')).toBeTruthy();
    expect(screen.getByLabelText('17 Preview RP, preview only')).toBeTruthy();
    expect(screen.getByText(/×2 Boost/)).toBeTruthy();
    expect(screen.getByText(/Preview RP/)).toBeTruthy();
    expect(screen.getByText('17')).toBeTruthy();
    await waitFor(() => {
      expect(document.querySelector('canvas[data-sprite="coin"]')).not.toBeNull();
      expect(document.querySelector('canvas[data-sprite="rp"]')).not.toBeNull();
      expect(document.querySelector('canvas[data-sprite="icon_wallet"]')).not.toBeNull();
      const boost = screen.getByTestId('boost-indicator');
      expect(boost.querySelector('canvas[data-sprite="boost_x2"]')).not.toBeNull();
      expect(boost.querySelector('canvas[data-sprite="boost_hours"]')).not.toBeNull();
    });

    // The HUD is one compact status bar: sound, music and How to Play live in
    // More -> Settings now, not above the game console.
    expect(screen.queryByRole('button', { name: 'Sound effects' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Music' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'How to Play' })).toBeNull();
    expect(screen.getByRole('banner').className).toContain('hud-bar');
    handle.store.dispose();
  });

  it('omits the boost indicator when no boost is active', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<Hud />, handle.store);
    expect(screen.queryByTestId('boost-indicator')).toBeNull();
    handle.store.dispose();
  });

  it('uses the lowest boost_hours frame for a short boost', async () => {
    const handle = createTestStore({ save: makeSave(NOW, { boost: { remainingMs: 60_000 } }) });
    renderWithStore(<Hud />, handle.store);
    await waitFor(() => {
      expect(document.querySelector('canvas[data-sprite="boost_hours"]')).not.toBeNull();
      // ceil(60_000 / 3_600_000) - 1 clamps to 0, so frame 0 starts at sx=0.
      expect(
        fakeCtx.drawImageCalls.some((args) => args[1] === 0 && args[3] === 40 && args[4] === 16),
      ).toBe(true);
    });
    handle.store.dispose();
  });

  it('picks the boost_hours frame from the remaining boost time', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, { boost: { remainingMs: 2 * 3_600_000 + 60_000 } }),
    });
    renderWithStore(<Hud />, handle.store);
    await waitFor(() => {
      expect(document.querySelector('canvas[data-sprite="boost_hours"]')).not.toBeNull();
      // 2h 1m remaining -> ceil(2.016) - 1 = 2. Mock atlas places boost_hours
      // at x=0 w=40, so frame 2 starts at sx=80.
      expect(
        fakeCtx.drawImageCalls.some((args) => args[1] === 80 && args[3] === 40 && args[4] === 16),
      ).toBe(true);
    });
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

  it('disables Watch Ad with a visible cooldown reason, enables when eligible', async () => {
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
    await waitFor(() => {
      expect(enabled.querySelector('canvas[data-sprite="icon_watch_ad"]')).not.toBeNull();
    });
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
    expect(bar).toHaveAttribute('data-kind', 'progress');
    expect(bar).toHaveAttribute('data-tone', 'blue');
    await waitFor(() => {
      expect(section.querySelector('canvas[data-sprite="truck"]')).not.toBeNull();
    });
    expect(screen.queryByRole('button', { name: /Relocate to/ })).toBeNull();
    first.unmount();
    handle.store.dispose();

    const ready = createTestStore({
      save: makeSave(NOW, { economy: { cityLifetimeCoins: RELOCATION_TARGET } }),
    });
    renderWithStore(<RelocationBar />, ready.store);
    expect(screen.getByText(/Stay bonus \+0%/)).toBeTruthy();
    const user = userEvent.setup();
    const relocate = screen.getByRole('button', { name: 'Relocate to Amberfield' });
    expect(relocate.className).toContain('sprite-button');
    await user.click(relocate);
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
