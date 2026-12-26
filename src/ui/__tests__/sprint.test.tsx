/**
 * Hustle Sprint UI: SprintTab intro card and the full SprintMode screen.
 *
 * State is driven through real store actions (plus the deterministic winning
 * loop) rather than private hooks; atlas/canvas/ResizeObserver are faked.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite, CustomersMeta } from '../../art/atlas';
import { loadAtlas, loadCustomersMeta } from '../../art/atlas';
import { drawBackdrop } from '../../art/cityStage';
import { CITY_DEFS } from '../../game/config';
import { formatFull } from '../../game/format';
import { sprintBulkCost } from '../../game/sprint';
import type { RewardAdProvider } from '../../ads/RewardAdProvider';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import type { GameStore } from '../../store/gameStore';
import { AppShell } from '../AppShell';
import { clearAtlasHookCache } from '../kit/atlas';
import { SprintMode } from '../SprintMode';
import { SprintTab } from '../tabs/SprintTab';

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

interface FakeContext {
  ctx: CanvasRenderingContext2D;
}

function makeFakeContext(): FakeContext {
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
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D };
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

function setVisibility(state: 'visible' | 'hidden'): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

beforeEach(() => {
  clearAtlasHookCache();
  fakeCtx = makeFakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(fakeCtx.ctx);
  rafPending = new Map();
  rafSeq = 0;
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    rafSeq += 1;
    rafPending.set(rafSeq, cb);
    return rafSeq;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    rafPending.delete(id);
  });
  FakeResizeObserver.latest = null;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  setVisibility('visible');
  loadAtlasMock.mockImplementation((name: string) =>
    Promise.resolve(name === 'common' ? COMMON_ATLAS : CITY_ATLAS),
  );
  loadCustomersMetaMock.mockResolvedValue(META);
  drawBackdropMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  setVisibility('visible');
});

// --- Helpers ---------------------------------------------------------------

function startPlaying(handle: TestStoreHandle): void {
  act(() => {
    handle.store.startSprint();
    handle.store.beginSprintRound();
  });
}

/**
 * Deterministic loop through real actions: tap once per 100ms step, Max-buy
 * the cheap tiers, jump to expiry once the quota is earned. Stops when the
 * phase leaves `playing`; `startClear` advances through a round clear.
 */
function drivePlaying(handle: TestStoreHandle, advanceClears: boolean): void {
  const { store, clock } = handle;
  for (let step = 0; step < 1800; step += 1) {
    const run = store.getSnapshot().runtime.sprint;
    if (run === null) throw new Error('Sprint run disappeared');
    if (run.phase === 'won' || run.phase === 'lost') return;
    if (run.phase === 'round_clear') {
      if (!advanceClears) return;
      store.startNextSprintRound();
      continue;
    }
    if (run.phase !== 'playing') throw new Error(`Unexpected phase ${run.phase}`);
    clock.advance(100);
    store.tapSprint();
    for (let tier = 0; tier < 4; tier += 1) store.buySprint(tier, 'max');
    const after = store.getSnapshot().runtime.sprint;
    if (after !== null && after.phase === 'playing' && after.round.earned >= after.round.quota) {
      clock.advance(Math.max(0, after.timeRemainingMs));
      store.tick();
    }
  }
  throw new Error('Sprint did not finish within the step budget');
}

function sprintRecords(store: GameStore): unknown {
  const { sprint } = store.getSnapshot().save;
  return { ...sprint, winningDays: [...sprint.winningDays] };
}

// --- SprintTab -------------------------------------------------------------

describe('SprintTab', () => {
  it('shows the intro copy, persistent records, badge progress and notes', async () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        sprint: { stage: 2, bestScore: 12_345, wins: 3, winningDays: ['2026-01-10', '2026-01-11'] },
      }),
    });
    renderWithStore(<SprintTab />, handle.store);

    expect(screen.getByRole('heading', { name: 'Hustle Sprint', level: 2 })).toBeTruthy();
    expect(
      screen.getByText(
        'Three 60-second rounds. Each round gives a fresh bankroll and a coin-earned quota. Spend coins on temporary upgrades, earn your quota before time runs out, and clear all three rounds to win.',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Stage: 2')).toBeTruthy();
    expect(screen.getByText(/Best score/)).toBeTruthy();
    expect(screen.getByLabelText('Best score: 12,345')).toHaveTextContent('12.3K');
    expect(screen.getByLabelText('Wins: 3')).toBeTruthy();
    expect(screen.getByLabelText('Winning days: 2/5')).toHaveTextContent('2/5');
    expect(screen.getAllByText(/Hustle Badge/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Not claimed yet/)).toBeTruthy();
    expect(screen.getByText(/After claiming: \+5% tap power/)).toBeTruthy();
    expect(screen.getByText(/Quota multiplier/)).toBeTruthy();
    expect(screen.getByText(/1\.06/)).toBeTruthy();
    expect(screen.getByText(/does not affect main-game progress/i)).toBeTruthy();
    await waitFor(() => {
      expect(document.querySelector('canvas[data-sprite="trophy"]')).not.toBeNull();
    });
    expect(screen.getByRole('button', { name: 'Start Sprint' }).className).toContain(
      'sprite-button',
    );
    handle.store.dispose();
  });

  it('shows the Hustle Badge claimed status when claimed', () => {
    const handle = createTestStore({
      save: makeSave(NOW, {
        sprint: { winningDays: ['2026-01-10', '2026-01-11', '2026-01-12', '2026-01-13', '2026-01-14'] },
        achievements: { claimedIds: ['hustle-badge'] },
      }),
    });
    renderWithStore(<SprintTab />, handle.store);
    expect(screen.getByText(/5\/5/)).toBeTruthy();
    expect(screen.getByText(/Hustle Badge.*Claimed|Claimed.*Hustle Badge/s)).toBeTruthy();
    handle.store.dispose();
  });

  it('starts a run at round_intro when Start Sprint is clicked', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<SprintTab />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Start Sprint' }));
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.phase).toBe('round_intro');
    expect(run?.roundIndex).toBe(0);
    handle.store.dispose();
  });
});

// --- SprintMode: intro / playing ------------------------------------------

describe('SprintMode intro and playing', () => {
  it('shows the Round 1 intro modal with bankroll, quota and 60 seconds, with no Close button', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
    });
    renderWithStore(<SprintMode />, handle.store);

    expect(screen.getByRole('region', { name: 'Hustle Sprint' })).toBeTruthy();
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Round 1' })).toBeTruthy();
    expect(dialog.textContent).toContain('25');
    expect(dialog.textContent).toContain('100');
    expect(dialog.textContent).toContain('60 seconds');
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();

    const user = userEvent.setup();
    await user.click(within(dialog).getByRole('button', { name: 'Start Round 1' }));
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('playing');
    expect(screen.queryByRole('dialog')).toBeNull();
    handle.store.dispose();
  });

  it('shows affordable state, buys with the temporary wallet, applies buy mode, and leaves the main economy unchanged', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    const economyBefore = JSON.stringify(handle.store.getSnapshot().save.economy);
    renderWithStore(<SprintMode />, handle.store);
    const user = userEvent.setup();

    const standCard = screen.getByRole('article', { name: 'Street Stand' });
    expect(within(standCard).getByText('Lv 0')).toBeTruthy();
    expect(within(standCard).getByText('Affordable')).toBeTruthy();
    // Affordability is a visible ring around the opaque sprite panel (never
    // a background hidden behind the nine-slice canvas or dark-on-dark text).
    expect(standCard.className).toContain('ring-gold');
    expect(standCard.className).not.toContain('text-ink');

    const shopCard = screen.getByRole('article', { name: 'Corner Shop' });
    expect(within(shopCard).getByText(/Need 475 more/)).toBeTruthy();
    expect(within(shopCard).getByRole('button', { name: /Buy Corner Shop/ })).toBeDisabled();

    // Shared buy mode applies to every card's Buy control.
    await user.click(screen.getByRole('button', { name: '×10' }));
    const runBefore = handle.store.getSnapshot().runtime.sprint;
    expect(runBefore).not.toBeNull();
    const cost10 = sprintBulkCost(runBefore as NonNullable<typeof runBefore>, 0, 10);
    expect(
      within(standCard).getByRole('button', {
        name: `Buy Street Stand ×10 for ${formatFull(cost10)} coins`,
      }),
    ).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '×1' }));
    const earnedBefore = handle.store.getSnapshot().runtime.sprint?.round.earned ?? -1;
    await user.click(
      within(standCard).getByRole('button', { name: /^Buy Street Stand ×1 for 10 coins$/ }),
    );
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.round.levels[0]).toBe(1);
    expect(run?.round.earned).toBe(earnedBefore);
    expect(JSON.stringify(handle.store.getSnapshot().save.economy)).toBe(economyBefore);
    handle.store.dispose();
  });

  it('shows all six tier cards with level, income and next cost', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<SprintMode />, handle.store);
    for (const name of ['Street Stand', 'Corner Shop', 'Bakery', 'Workshop', 'Warehouse', 'HQ Tower']) {
      const card = screen.getByRole('article', { name });
      expect(within(card).getByText('Lv 0')).toBeTruthy();
      expect(card.textContent).toContain('/s');
      expect(within(card).getByRole('button', { name: new RegExp(`^Buy ${name} `) })).toBeTruthy();
    }
    handle.store.dispose();
  });

  it('tap button earns into quota/score only, never the main wallet', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<SprintMode />, handle.store);
    const user = userEvent.setup();
    const mainCoinsBefore = handle.store.getSnapshot().save.economy.coins;

    await user.click(screen.getByRole('button', { name: 'Tap to earn 1 coins' }));
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.round.earned).toBe(1);

    const quota = screen.getByRole('progressbar', { name: /quota/i });
    expect(quota).toHaveAttribute('aria-valuemax', '100');
    expect(quota).toHaveAttribute('aria-valuenow', '1');
    expect(quota).toHaveAttribute('data-kind', 'pips');
    expect(quota.querySelector('canvas')).not.toBeNull();
    const timer = screen.getByRole('progressbar', { name: 'Sprint timer' });
    expect(timer).toHaveAttribute('data-kind', 'timer');
    expect(timer).toHaveAttribute('aria-valuemax', '60000');
    expect(timer.querySelector('canvas')).not.toBeNull();
    expect(screen.getByText(/Stage 1 · Round 1 of 3/)).toBeTruthy();
    expect(screen.getByText(/Score/)).toBeTruthy();
    expect(handle.store.getSnapshot().save.economy.coins).toBe(mainCoinsBefore);
    handle.store.dispose();
  });

  it('canvas pointer taps in sprint mode earn into the round and never main coins', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    // The backdrop canvas lives in AppShell, outside SprintMode.
    renderWithStore(<AppShell />, handle.store);
    const canvas = await screen.findByRole('img', { name: /Sprint market/ });
    const mainCoinsBefore = handle.store.getSnapshot().save.economy.coins;
    const earnedBefore = handle.store.getSnapshot().runtime.sprint?.round.earned ?? -1;
    fireEvent.pointerDown(canvas);
    expect(handle.store.getSnapshot().runtime.sprint?.round.earned).toBeGreaterThan(earnedBefore);
    expect(handle.store.getSnapshot().save.economy.coins).toBe(mainCoinsBefore);
    handle.store.dispose();
  });

  it('timer renders mm:ss through PixelText with the seconds label, 01:00 to 00:59 under the fake clock', () => {
    // Keep the common atlas pending so PixelText shows its real-text fallback.
    loadAtlasMock.mockImplementation((name: string) =>
      name === 'common' ? new Promise<Atlas>(() => undefined) : Promise.resolve(CITY_ATLAS),
    );
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<SprintMode />, handle.store);

    const timer = screen.getByRole('img', { name: 'Time remaining 60 seconds' });
    expect(timer.textContent).toBe('01:00');

    act(() => {
      handle.clock.advance(1000);
      handle.store.tick();
    });
    const next = screen.getByRole('img', { name: 'Time remaining 59 seconds' });
    expect(next.textContent).toBe('00:59');
    handle.store.dispose();
  });

  it('disables tap, buy and pause controls when not playing', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
    });
    renderWithStore(<SprintMode />, handle.store);
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDisabled();
    expect(
      within(screen.getByRole('article', { name: 'Street Stand' })).getByRole('button', {
        name: /Buy Street Stand/,
      }),
    ).toBeDisabled();
    handle.store.dispose();
  });
});

// --- SprintMode: pause ------------------------------------------------------

describe('SprintMode pause', () => {
  it('Pause opens the modal with Resume/Restart Run/Quit to City, Esc resumes through AppShell, and no Close button', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Paused' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Restart Run' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Quit to City' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('paused');
    // Arena controls behind the pause modal are inert.
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeDisabled();

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('playing');
    expect(screen.queryByRole('dialog')).toBeNull();

    // Resume button path.
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('playing');
    handle.store.dispose();
  });

  it('Restart Run resets to the Round 1 intro at the same stage with records unchanged', async () => {
    const handle = createTestStore({ save: makeSave(NOW, { sprint: { stage: 3 } }) });
    startPlaying(handle);
    const recordsBefore = sprintRecords(handle.store);
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Restart Run' }));
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.phase).toBe('round_intro');
    expect(run?.roundIndex).toBe(0);
    expect(run?.stage).toBe(3);
    expect(handle.store.getSnapshot().runtime.modal).toBeNull();
    expect(sprintRecords(handle.store)).toEqual(recordsBefore);
    handle.store.dispose();
  });

  it('Quit to City returns to Upgrades with records unchanged', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    const recordsBefore = sprintRecords(handle.store);
    const economyBefore = JSON.stringify(handle.store.getSnapshot().save.economy);
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Pause' }));
    await user.click(screen.getByRole('button', { name: 'Quit to City' }));
    expect(handle.store.getSnapshot().runtime.sprint).toBeNull();
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');
    expect(sprintRecords(handle.store)).toEqual(recordsBefore);
    expect(JSON.stringify(handle.store.getSnapshot().save.economy)).toBe(economyBefore);
    handle.store.dispose();
  });
});

// --- SprintMode: clear / lost / won -----------------------------------------

describe('SprintMode results', () => {
  it('round_clear shows Start Round 2 with no Close button, and clicking it starts round 2', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    drivePlaying(handle, false);
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('round_clear');

    renderWithStore(<SprintMode />, handle.store);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Round 1 Clear!' })).toBeTruthy();
    expect(dialog.textContent).toContain('25,000');
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();

    const user = userEvent.setup();
    await user.click(within(dialog).getByRole('button', { name: 'Start Round 2' }));
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.phase).toBe('playing');
    expect(run?.roundIndex).toBe(1);
    expect(screen.getByRole('img', { name: 'Time remaining 60 seconds' })).toBeTruthy();
    handle.store.dispose();
  });

  it('lost shows failed round, earned/quota and score/best with no Close; Retry keeps the stage', async () => {
    const handle = createTestStore({ save: makeSave(NOW, { sprint: { stage: 2, bestScore: 500 } }) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
      handle.clock.advance(60_000);
      handle.store.tick();
    });
    expect(handle.store.getSnapshot().runtime.sprint?.phase).toBe('lost');

    renderWithStore(<SprintMode />, handle.store);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Sprint Lost' })).toBeTruthy();
    expect(dialog.textContent).toContain('Round 1');
    expect(dialog.textContent).toContain('0');
    expect(dialog.textContent).toContain('106');
    expect(dialog.textContent).toContain('500');
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();

    const user = userEvent.setup();
    await user.click(within(dialog).getByRole('button', { name: 'Retry' }));
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.phase).toBe('round_intro');
    expect(run?.stage).toBe(2);
    expect(run?.roundIndex).toBe(0);
    handle.store.dispose();
  });

  it('lost Back to City exits to Upgrades', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
      handle.clock.advance(60_000);
      handle.store.tick();
    });
    renderWithStore(<SprintMode />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Back to City' }));
    expect(handle.store.getSnapshot().runtime.sprint).toBeNull();
    expect(handle.store.getSnapshot().runtime.tab).toBe('upgrades');
    handle.store.dispose();
  });

  it('won shows score, best, new stage, claimable Sprint achievements and Mechanic unlocked, with no Close', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    act(() => {
      handle.store.startSprint();
      handle.store.beginSprintRound();
    });
    drivePlaying(handle, true);
    const run = handle.store.getSnapshot().runtime.sprint;
    expect(run?.phase).toBe('won');
    expect(handle.store.getSnapshot().save.sprint.stage).toBe(2);

    renderWithStore(<SprintMode />, handle.store);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Sprint Won!' })).toBeTruthy();
    expect(dialog.textContent).toContain('Score:');
    expect(dialog.textContent).toContain('Best score:');
    expect(dialog.textContent).toContain('New Stage: 2');
    expect(dialog.textContent).toContain('First Win');
    expect(dialog.textContent).toContain('20');
    expect(dialog.textContent).toContain('Mechanic unlocked');
    expect(within(dialog).getByRole('button', { name: 'View Achievements' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Back to City' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Close/ })).toBeNull();
    handle.store.dispose();
  });

  it('announces Mechanic unlocked only on the win that newly unlocks it, not on a repeat win', async () => {
    const user = userEvent.setup();

    // First win from a save where Mechanic is locked, driven through real
    // store actions while SprintMode is mounted: the line appears.
    const first = createTestStore({ save: makeSave(NOW) });
    expect(first.store.getSnapshot().save.staff.unlockedIds).not.toContain('mechanic');
    const firstView = renderWithStore(<AppShell />, first.store);
    act(() => {
      first.store.startSprint();
      first.store.beginSprintRound();
    });
    act(() => {
      drivePlaying(first, true);
    });
    expect(first.store.getSnapshot().runtime.sprint?.phase).toBe('won');
    expect(first.store.getSnapshot().save.sprint.wins).toBe(1);
    expect(first.store.getSnapshot().save.staff.unlockedIds).toContain('mechanic');
    const firstDialog = screen.getByRole('dialog');
    expect(within(firstDialog).getByRole('heading', { name: 'Sprint Won!' })).toBeTruthy();
    expect(within(firstDialog).getByText('Mechanic unlocked')).toBeTruthy();
    await user.click(within(firstDialog).getByRole('button', { name: 'Back to City' }));
    expect(first.store.getSnapshot().runtime.sprint).toBeNull();
    firstView.unmount();
    first.store.dispose();

    // Repeat win with Mechanic already unlocked (consistent prior-win save):
    // the line must not reappear.
    const repeat = createTestStore({
      save: makeSave(NOW, {
        sprint: { wins: 1 },
        staff: { unlockedIds: ['mechanic'] },
      }),
    });
    expect(repeat.store.getSnapshot().save.staff.unlockedIds).toContain('mechanic');
    renderWithStore(<AppShell />, repeat.store);
    act(() => {
      repeat.store.startSprint();
      repeat.store.beginSprintRound();
    });
    act(() => {
      drivePlaying(repeat, true);
    });
    expect(repeat.store.getSnapshot().runtime.sprint?.phase).toBe('won');
    expect(repeat.store.getSnapshot().save.sprint.wins).toBe(2);
    const secondDialog = screen.getByRole('dialog');
    expect(within(secondDialog).getByRole('heading', { name: 'Sprint Won!' })).toBeTruthy();
    expect(within(secondDialog).queryByText('Mechanic unlocked')).toBeNull();
    repeat.store.dispose();
  });

  it('won View Achievements lands on Crew achievements and Back to City lands on Upgrades', async () => {
    const wonHandle = (): TestStoreHandle => {
      const handle = createTestStore({ save: makeSave(NOW) });
      act(() => {
        handle.store.startSprint();
        handle.store.beginSprintRound();
      });
      drivePlaying(handle, true);
      return handle;
    };

    const first = wonHandle();
    renderWithStore(<SprintMode />, first.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'View Achievements' }));
    expect(first.store.getSnapshot().runtime.sprint).toBeNull();
    expect(first.store.getSnapshot().runtime.tab).toBe('crew');
    expect(first.store.getSnapshot().runtime.crewSegment).toBe('achievements');
    first.store.dispose();

    const second = wonHandle();
    renderWithStore(<SprintMode />, second.store);
    await user.click(screen.getByRole('button', { name: 'Back to City' }));
    expect(second.store.getSnapshot().runtime.sprint).toBeNull();
    expect(second.store.getSnapshot().runtime.tab).toBe('upgrades');
    second.store.dispose();
  });
});

// --- AppShell integration -----------------------------------------------------

describe('AppShell Sprint integration', () => {
  it('renders SprintMode with the slim brand bar and no HUD controls or tabs while a run exists', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<AppShell />, handle.store);

    expect(screen.getByRole('region', { name: 'Hustle Sprint' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Market Hustle', level: 1 })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sound effects' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Music' })).toBeNull();
    expect(screen.getByRole('button', { name: /Tap to earn/ })).toBeTruthy();
    handle.store.dispose();
  });

  it('shows the SprintTab intro on the Sprint tab and Start Sprint enters the run', async () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    renderWithStore(<AppShell />, handle.store);
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: /Sprint/ }));
    expect(screen.getByRole('heading', { name: 'Hustle Sprint', level: 2 })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Start Sprint' }));
    expect(screen.getByRole('heading', { name: 'Round 1' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    handle.store.dispose();
  });

  it('AdOverlay renders nothing when getAdPresenter() returns null for a provider lacking presenting methods', () => {
    const fakeProvider: RewardAdProvider = {
      playAd: () => Promise.resolve('completed'),
    };
    const handle = createTestStore({ save: makeSave(NOW), adProvider: fakeProvider });
    expect(handle.store.getAdPresenter()).toBeNull();
    renderWithStore(<AppShell adProvider={handle.store.getAdPresenter()} />, handle.store);
    expect(screen.queryByTestId('ad-overlay')).toBeNull();
    expect(screen.queryByText(/Simulated preview ad/)).toBeNull();
    handle.store.dispose();
  });

  it('Space during a playing Sprint taps Sprint and never the main game through AppShell', () => {
    const handle = createTestStore({ save: makeSave(NOW) });
    startPlaying(handle);
    renderWithStore(<AppShell />, handle.store);
    const earnedBefore = handle.store.getSnapshot().runtime.sprint?.round.earned ?? -1;
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(handle.store.getSnapshot().runtime.sprint?.round.earned).toBeGreaterThan(earnedBefore);
    expect(handle.store.getSnapshot().save.economy.counters.taps).toBe(0);
    handle.store.dispose();
  });
});
