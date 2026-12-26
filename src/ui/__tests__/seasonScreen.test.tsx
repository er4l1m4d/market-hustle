/**
 * Seasons screen: loading/ready/error states, goals, reward chests, history,
 * focus management and store-backed claims through the real MoreTab route.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Atlas, AtlasSprite } from '../../art/atlas';
import { loadAtlas } from '../../art/atlas';
import { formatDuration, formatFull } from '../../game/format';
import { rankForSeason } from '../../game/ranking';
import {
  createSeasonState,
  elapsedSeasonFraction,
  seasonEndMs,
  seasonNumber,
} from '../../game/season';
import { createLocalSeasonProvider } from '../../platform/localProviders';
import type { SeasonOverview, SeasonProvider } from '../../platform/providers';
import {
  createTestStore,
  makeSave,
  renderWithStore,
  type TestStoreHandle,
} from '../../test/fixtures';
import { clearAtlasHookCache } from '../kit/atlas';
import { GameDataProvider } from '../providers';
import { MoreTab } from '../tabs/MoreTab';
import { ToastViewport } from '../ToastViewport';

vi.mock('../../art/atlas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../art/atlas')>();
  return { ...actual, loadAtlas: vi.fn() };
});

const loadAtlasMock = vi.mocked(loadAtlas);
const NOW = new Date(2026, 0, 15, 12, 0, 0).getTime();
const fixedNow = (): number => NOW;
const localSeason = createLocalSeasonProvider();

function makeAtlas(): Atlas {
  const sprites: Record<string, AtlasSprite> = {};
  let slot = 0;
  const add = (name: string, w: number, h: number, frames = 1): void => {
    sprites[name] = { name, x: slot * 160, y: 0, w, h, frames, fps: 0 };
    slot += 1;
  };
  add('panel_9slice', 24, 24);
  add('toast_9slice', 24, 24);
  add('toast_ok', 16, 16);
  add('toast_warn', 16, 16);
  add('bar_frame', 16, 8);
  add('bar_fill_green', 8, 8);
  add('bar_fill_blue', 8, 8);
  add('bar_fill_ember', 8, 8);
  add('button_normal', 48, 16);
  add('button_pressed', 48, 16);
  add('button_disabled', 48, 16);
  add('button_glow', 48, 16);
  add('season_banner', 128, 32);
  add('chest_closed', 24, 24);
  add('chest_open', 24, 24);
  add('icon_wallet', 24, 24);
  add('trophy', 24, 24);
  add('toggle_on', 24, 16);
  add('toggle_off', 24, 16);
  add('btn_close', 16, 16);
  add('story_empty_pocket', 32, 32);
  add('cap_meter', 80, 16, 9);
  add('cap_full_pulse', 80, 16, 2);
  add('timer_ring', 16, 16);
  add('wait_pips', 14, 4);
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
    add(`font_${char}`, 5, 7);
  }
  add('font_dot', 5, 7);
  add('font_comma', 5, 7);
  add('font_plus', 5, 7);
  add('font_colon', 5, 7);
  return {
    image: { width: slot * 160, height: 128 } as unknown as CanvasImageSource,
    sprites,
    json: {
      image: 'test-atlas.png',
      size: [slot * 160, 128],
      sprites: Object.values(sprites),
    },
  };
}

const ATLAS = makeAtlas();

class RecordingContext {
  imageSmoothingEnabled = true;
  fillStyle: string | CanvasGradient | CanvasPattern = '';
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  globalAlpha = 1;

  save(): void {
    return undefined;
  }

  restore(): void {
    return undefined;
  }

  translate(): void {
    return undefined;
  }

  scale(): void {
    return undefined;
  }

  setTransform(): void {
    return undefined;
  }

  clearRect(): void {
    return undefined;
  }

  fillRect(): void {
    return undefined;
  }

  drawImage(): void {
    return undefined;
  }
}

let contexts = new WeakMap<HTMLCanvasElement, RecordingContext>();
const handles: TestStoreHandle[] = [];

function track(handle: TestStoreHandle): TestStoreHandle {
  handles.push(handle);
  return handle;
}

function renderSeason(handle: TestStoreHandle, provider?: SeasonProvider): void {
  handle.store.setTab('more');
  const dataProps = provider === undefined ? {} : { season: provider };
  renderWithStore(
    <GameDataProvider now={fixedNow} {...dataProps}>
      <MoreTab />
      <ToastViewport />
    </GameDataProvider>,
    handle.store,
  );
}

function goalRow(title: string): HTMLElement {
  const label = screen.getByText(title);
  const row = label.closest('.sprite-panel');
  if (!(row instanceof HTMLElement)) throw new Error(`Missing goal row for ${title}`);
  return row;
}

function tierRow(threshold: number): HTMLElement {
  const button = screen.getByRole('button', {
    name: `Claim season reward: ${String(threshold)} points`,
  });
  const row = button.closest('.sprite-panel');
  if (!(row instanceof HTMLElement)) {
    throw new Error(`Missing reward row for ${String(threshold)}`);
  }
  return row;
}

function createDeferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  clearAtlasHookCache();
  contexts = new WeakMap();
  loadAtlasMock.mockImplementation(() => Promise.resolve(ATLAS));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
    contextId: string,
  ): RenderingContext | null {
    if (contextId !== '2d') return null;
    let context = contexts.get(this);
    if (!context) {
      context = new RecordingContext();
      contexts.set(this, context);
    }
    return context as unknown as RenderingContext;
  });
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
  for (const handle of handles.splice(0)) handle.store.dispose();
  vi.unstubAllGlobals();
});

describe('Seasons screen', () => {
  it('shows loading, then the header, goals, locked chests and empty history', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    renderSeason(handle);

    fireEvent.click(screen.getByRole('button', { name: 'Seasons' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('season');
    expect(screen.getByRole('status')).toHaveTextContent('Loading season…');
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();

    const heading = await screen.findByRole('heading', { name: 'Season 1' });
    expect(heading).toHaveAttribute('tabindex', '-1');
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.queryByRole('status')).toBeNull();

    expect(
      screen.getByText(`Season ends in ${formatDuration(seasonEndMs(0) - NOW)}`),
    ).toBeTruthy();
    expect(screen.getByText('Cap: 400 points')).toBeTruthy();
    const expectedRank = rankForSeason(0, 0, elapsedSeasonFraction(NOW, 0));
    expect(expectedRank).toBe(10);
    expect(screen.getByText(`Rank #${String(expectedRank)} this season`)).toBeTruthy();

    const capBar = screen.getByRole('progressbar', { name: 'Season points to cap' });
    expect(capBar).toHaveAttribute('aria-valuenow', '0');
    expect(capBar).toHaveAttribute('aria-valuemax', '400');

    expect(screen.getByRole('heading', { name: 'Season goals' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Season rewards' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Past seasons' })).toBeTruthy();
    expect(screen.getByText('No finished seasons yet.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();

    const goals = [
      { title: 'Claim daily goals', target: 5, bonus: 25, rp: 10 },
      { title: 'Clear Sprint rounds', target: 6, bonus: 35, rp: 15 },
      { title: 'Claim achievements', target: 2, bonus: 35, rp: 15 },
    ] as const;
    for (const goal of goals) {
      const row = goalRow(goal.title);
      expect(within(row).getByText(`0 / ${String(goal.target)}`)).toBeTruthy();
      expect(
        within(row).getByText(
          `+${String(goal.bonus)} season points · +${String(goal.rp)} Preview RP`,
        ),
      ).toBeTruthy();
      const progress = within(row).getByRole('progressbar', { name: `${goal.title} progress` });
      expect(progress).toHaveAttribute('aria-valuenow', '0');
      expect(progress).toHaveAttribute('aria-valuemax', String(goal.target));
      const button = within(row).getByRole('button', { name: `Claim goal: ${goal.title}` });
      expect(button).toBeDisabled();
      expect(button).toHaveTextContent('Claim');
    }

    const tiers = [
      { threshold: 20, rp: 5 },
      { threshold: 50, rp: 10 },
      { threshold: 100, rp: 15 },
      { threshold: 175, rp: 20 },
      { threshold: 275, rp: 25 },
      { threshold: 400, rp: 35 },
    ] as const;
    for (const tier of tiers) {
      const row = tierRow(tier.threshold);
      expect(within(row).getByText(`${String(tier.threshold)} points`)).toBeTruthy();
      expect(within(row).getByText(`+${String(tier.rp)} Preview RP`)).toBeTruthy();
      expect(within(row).getByText('Locked')).toBeTruthy();
      const button = within(row).getByRole('button', {
        name: `Claim season reward: ${String(tier.threshold)} points`,
      });
      expect(button).toBeDisabled();
      expect(button).toHaveTextContent('Claim');
    }

    await waitFor(() => {
      expect(document.querySelectorAll('canvas[data-sprite="chest_closed"]')).toHaveLength(6);
    });
    expect(document.querySelectorAll('canvas[data-sprite="chest_open"]')).toHaveLength(0);
    expect(document.querySelector('canvas[data-sprite="season_banner"]')).not.toBeNull();
    const historyHeading = screen.getByRole('heading', { name: 'Past seasons' });
    expect(historyHeading.querySelector('canvas[data-sprite="icon_wallet"]')).not.toBeNull();
  });

  it('claims a reached goal with RP, bonus points, updated points/cap bar and toast', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: {
            ...createSeasonState(0),
            points: 25,
            counters: { dailyGoals: 5 },
          },
        }),
        now: NOW,
      }),
    );
    renderSeason(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    await screen.findByRole('heading', { name: 'Season 1' });

    expect(screen.getByText('5 / 5')).toBeTruthy();
    const claimButton = screen.getByRole('button', { name: 'Claim goal: Claim daily goals' });
    expect(claimButton).toBeEnabled();
    expect(claimButton).toHaveAttribute('data-glow', 'true');
    expect(claimButton).toHaveTextContent('Claim');
    expect(screen.getByText('25', { selector: 'strong' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Claim goal: Clear Sprint rounds' }),
    ).toBeDisabled();

    await user.click(claimButton);

    const after = handle.store.getSnapshot().save;
    expect(after.season.points).toBe(50);
    expect(after.season.claimedGoalIds).toEqual(['daily_goals']);
    expect(after.rp.entries).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 10,
        source: 'Season 1 goal daily_goals',
      },
    ]);
    expect(
      await screen.findByText('Season goal claimed: +10 Preview RP, +25 season points'),
    ).toBeTruthy();

    await waitFor(() => {
      expect(claimButton).toBeDisabled();
      expect(claimButton).toHaveTextContent('Claimed');
      expect(screen.getByText('50', { selector: 'strong' })).toBeTruthy();
      expect(
        screen.getByRole('progressbar', { name: 'Season points to cap' }),
      ).toHaveAttribute('aria-valuenow', '50');
    });
    expect(claimButton).toHaveAttribute('data-glow', 'false');
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { name: 'Season 1' }));
  });

  it('claims reward tiers in order, opening chests without changing season points', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, { season: { ...createSeasonState(0), points: 100 } }),
        now: NOW,
      }),
    );
    renderSeason(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    await screen.findByRole('heading', { name: 'Season 1' });
    await waitFor(() => {
      expect(document.querySelectorAll('canvas[data-sprite="chest_closed"]')).toHaveLength(6);
    });

    const button20 = screen.getByRole('button', { name: 'Claim season reward: 20 points' });
    const button50 = screen.getByRole('button', { name: 'Claim season reward: 50 points' });
    const button100 = screen.getByRole('button', { name: 'Claim season reward: 100 points' });
    expect(button20).toBeEnabled();
    expect(button20).toHaveAttribute('data-glow', 'true');
    expect(button50).toBeDisabled();
    expect(button100).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Claim season reward: 175 points' }),
    ).toBeDisabled();
    expect(within(tierRow(20)).getByText('Ready')).toBeTruthy();
    expect(within(tierRow(50)).getByText('Claim earlier rewards first')).toBeTruthy();
    expect(within(tierRow(100)).getByText('Claim earlier rewards first')).toBeTruthy();
    expect(within(tierRow(175)).getByText('Locked')).toBeTruthy();

    await user.click(button20);

    let save = handle.store.getSnapshot().save;
    expect(save.season.points).toBe(100);
    expect(save.season.claimedTierIds).toEqual(['tier_20']);
    expect(save.rp.entries).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 5,
        source: 'Season 1 tier tier_20',
      },
    ]);
    expect(await screen.findByText('Season reward claimed: +5 Preview RP')).toBeTruthy();

    await waitFor(() => {
      expect(button20).toBeDisabled();
      expect(button20).toHaveTextContent('Claimed');
      expect(button50).toBeEnabled();
      expect(tierRow(20).querySelector('canvas[data-sprite="chest_open"]')).not.toBeNull();
    });
    expect(within(tierRow(20)).getAllByText('Claimed')).toHaveLength(2);
    expect(tierRow(50).querySelector('canvas[data-sprite="chest_closed"]')).not.toBeNull();

    await user.click(button50);

    save = handle.store.getSnapshot().save;
    expect(save.season.points).toBe(100);
    expect(save.season.claimedTierIds).toEqual(['tier_20', 'tier_50']);
    expect(save.rp.entries).toEqual([
      {
        id: 1,
        at: NOW,
        type: 'engagement',
        amount: 5,
        source: 'Season 1 tier tier_20',
      },
      {
        id: 2,
        at: NOW,
        type: 'engagement',
        amount: 10,
        source: 'Season 1 tier tier_50',
      },
    ]);
    expect(await screen.findByText('Season reward claimed: +10 Preview RP')).toBeTruthy();

    await waitFor(() => {
      expect(button100).toBeEnabled();
      expect(button100).toHaveAttribute('data-glow', 'true');
      expect(button20).toBeDisabled();
      expect(button50).toBeDisabled();
    });
    expect(document.querySelectorAll('canvas[data-sprite="chest_open"]')).toHaveLength(2);
    expect(document.querySelectorAll('canvas[data-sprite="chest_closed"]')).toHaveLength(4);
    expect(document.activeElement).not.toBe(screen.getByRole('heading', { name: 'Season 1' }));
  });

  it('keeps an out-of-order reward disabled and ignores clicks on it', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: {
            ...createSeasonState(0),
            points: 100,
            claimedTierIds: ['tier_20'],
          },
        }),
        now: NOW,
      }),
    );
    renderSeason(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    await screen.findByRole('heading', { name: 'Season 1' });
    await waitFor(() => {
      expect(document.querySelectorAll('canvas[data-sprite="chest_open"]')).toHaveLength(1);
    });

    const button20 = screen.getByRole('button', { name: 'Claim season reward: 20 points' });
    const button50 = screen.getByRole('button', { name: 'Claim season reward: 50 points' });
    const button100 = screen.getByRole('button', { name: 'Claim season reward: 100 points' });
    expect(button20).toBeDisabled();
    expect(button20).toHaveTextContent('Claimed');
    expect(button50).toBeEnabled();
    expect(button100).toBeDisabled();
    expect(within(tierRow(50)).getByText('Ready')).toBeTruthy();
    expect(within(tierRow(100)).getByText('Claim earlier rewards first')).toBeTruthy();
    expect(within(tierRow(100)).getByRole('button')).toHaveTextContent('Claim');

    const before = handle.store.getSnapshot().save;
    await user.click(button100);
    expect(handle.store.getSnapshot().save).toBe(before);
    expect(handle.store.getSnapshot().save.rp.entries).toEqual([]);
    expect(handle.store.getSnapshot().save.season.points).toBe(100);
    expect(button100).toBeDisabled();
  });

  it('lists past seasons newest first with formatted numbers in .num spans', async () => {
    const handle = track(
      createTestStore({
        save: makeSave(NOW, {
          season: {
            ...createSeasonState(2),
            history: [
              { seasonIndex: 0, points: 120, rank: 2, rewardRp: 60 },
              { seasonIndex: 1, points: 300, rank: 1, rewardRp: 100 },
            ],
          },
        }),
        now: NOW,
      }),
    );
    renderSeason(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    await screen.findByRole('heading', { name: 'Season 3' });

    expect(screen.queryByText('No finished seasons yet.')).toBeNull();
    const list = screen.getByRole('list');
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    const first = items[0];
    const second = items[1];
    if (!first || !second) throw new Error('Missing history entries');
    expect(first.textContent).toBe(
      `Season ${String(seasonNumber(1))} — ${formatFull(300)} pts — rank #1 — +100 Preview RP`,
    );
    expect(second.textContent).toBe(
      `Season ${String(seasonNumber(0))} — ${formatFull(120)} pts — rank #2 — +60 Preview RP`,
    );
    expect(first.textContent).toBe('Season 2 — 300 pts — rank #1 — +100 Preview RP');
    expect(second.textContent).toBe('Season 1 — 120 pts — rank #2 — +60 Preview RP');
    expect(Array.from(first.querySelectorAll('span.num')).map((el) => el.textContent)).toEqual([
      '2',
      '300',
      '1',
      '100',
    ]);
    expect(Array.from(second.querySelectorAll('span.num')).map((el) => el.textContent)).toEqual([
      '1',
      '120',
      '2',
      '60',
    ]);
  });

  it('shows an error alert and retries into the season overview', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    let fail = true;
    const fakeSeason: SeasonProvider = {
      getSeasonOverview(save, nowMs) {
        if (fail) return Promise.reject(new Error('offline'));
        return localSeason.getSeasonOverview(save, nowMs);
      },
    };
    renderSeason(handle, fakeSeason);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('offline');
    expect(screen.queryByRole('heading', { name: /Season \d+/ })).toBeNull();

    fail = false;
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Season 1' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('No finished seasons yet.')).toBeTruthy();
  });

  it('keeps loading until a manual provider resolves and lets Back leave before data loads', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    const deferred = createDeferred<SeasonOverview>();
    const fakeSeason: SeasonProvider = {
      getSeasonOverview: () => deferred.promise,
    };
    renderSeason(handle, fakeSeason);
    const user = userEvent.setup();

    fireEvent.click(screen.getByRole('button', { name: 'Seasons' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading season…');
    expect(screen.queryByRole('heading', { name: /Season \d+/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading season…');

    const overview = await localSeason.getSeasonOverview(
      handle.store.getSnapshot().save,
      NOW,
    );
    await act(async () => {
      deferred.resolve(overview);
      await Promise.resolve();
    });

    const heading = await screen.findByRole('heading', { name: 'Season 1' });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('returns to the hub on Back and Escape and focuses the heading after load', async () => {
    const handle = track(createTestStore({ save: makeSave(NOW), now: NOW }));
    renderSeason(handle);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    const heading = await screen.findByRole('heading', { name: 'Season 1' });
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });

    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Seasons' }));

    await user.click(screen.getByRole('button', { name: 'Seasons' }));
    await screen.findByRole('heading', { name: 'Season 1' });
    act(() => {
      handle.store.handleEscape(NOW);
    });
    expect(handle.store.getSnapshot().runtime.moreView).toBe('hub');
    expect(screen.getByRole('heading', { name: 'More' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Seasons' }));
  });
});
